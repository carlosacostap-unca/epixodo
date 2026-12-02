import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { mock } from "node:test";

const key = createECDH("prime256v1");
const publicKey = key.generateKeys().toString("base64url");
const privateBytes = key.getPrivateKey();
const privateKey = Buffer.concat([Buffer.alloc(32 - privateBytes.length), privateBytes]).toString("base64url");
Object.assign(process.env, {
  POCKETBASE_URL: "https://pocketbase.test",
  POCKETBASE_ADMIN_TOKEN: "test-token",
  POCKETBASE_NORMALIZED_READS: "true",
  VAPID_SUBJECT: "mailto:reminders@example.test",
  VAPID_PUBLIC_KEY: publicKey,
  VAPID_PRIVATE_KEY: privateKey,
  REMINDER_CRON_SECRET: "test-key-test-key-test-key-test-key",
});

const subscription = {
  endpoint: "https://fcm.googleapis.com/fcm/send/valid:endpoint",
  keys: { p256dh: publicKey, auth: randomBytes(16).toString("base64url") },
};
const device = {
  id: "testdevice00001", owner: "testowner000001", time_zone: "America/Argentina/Buenos_Aires",
  endpoint: subscription.endpoint, p256dh: subscription.keys.p256dh, auth_secret: subscription.keys.auth,
};

class WebPushError extends Error {
  constructor(statusCode) {
    super(`Test push failed with ${statusCode}`);
    this.statusCode = statusCode;
  }
}

const sends = [];
let pushStatus = 200;
mock.module("web-push", { namedExports: {
  WebPushError,
  async sendNotification(sub, payload, options) {
    assert.deepEqual(sub, subscription);
    assert.equal(options.vapidDetails.publicKey, publicKey);
    sends.push(JSON.parse(payload));
    if (pushStatus !== 200) throw new WebPushError(pushStatus);
  },
} });

const receipts = new Map();
let claimedAt;
let nextReceipt = 0;
let deviceEnabled = true;
let taskCount = 2;
let candidate = null;
let stillCurrent = true;
const ok = (items) => Response.json({ items, totalPages: 1 });
mock.method(globalThis, "fetch", async (url, { method, body }) => {
  assert.equal(url.origin, "https://pocketbase.test");
  const [, , , collection, , id] = url.pathname.split("/");
  const filter = url.searchParams.get("filter");
  if (id && collection === "subject_events") {
    assert.equal(id, candidate.id);
    return Response.json({ owner: device.owner, remind_at: stillCurrent ? candidate.remind_at : "" });
  }
  if (filter?.includes("remind_at")) {
    assert.match(filter, /^owner = "testowner000001" && remind_at > ".+" && remind_at <= ".+"$/);
    return ok(collection === "subject_events" && candidate ? [candidate] : []);
  }
  if (collection === "tasks") {
    assert.match(filter, /^owner = "testowner000001" && status != "completed" && \(do_on = "(\d{4}-\d{2}-\d{2})" \|\| due_on = "\1"\)$/);
    assert.equal(url.searchParams.get("fields"), "id");
    return Response.json({ totalItems: taskCount });
  }
  if (collection === "task_push_devices") {
    if (method === "GET") return ok(deviceEnabled ? [device] : []);
    assert.equal(method, "DELETE");
    assert.equal(id, device.id);
    deviceEnabled = false;
    receipts.clear();
    return new Response(null, { status: 204 });
  }
  assert.ok(collection === "task_push_deliveries" || collection === "item_push_deliveries");
  const keyField = collection === "task_push_deliveries" ? "reminder_date" : "dispatch_key";

  if (method === "POST") {
    const { device: ownerDevice, [keyField]: date } = JSON.parse(body);
    assert.equal(ownerDevice, device.id);
    if (receipts.has(date)) return Response.json({ message: "Duplicate claim" }, { status: 400 });
    const receipt = { id: `receipt-${++nextReceipt}`, sent: false, claimed_at: claimedAt };
    receipts.set(date, receipt);
    return Response.json(receipt);
  }
  if (method === "GET") {
    const fields = new RegExp(`^device = "testdevice00001" && ${keyField} = "([a-f\\d-]+)"$`).exec(filter);
    assert.ok(fields);
    const receipt = receipts.get(fields[1]);
    return ok(receipt ? [receipt] : []);
  }
  const [date, receipt] = [...receipts.entries()].find(([, value]) => value.id === id) ?? [];
  if (!receipt) return new Response(null, { status: 404 });
  if (method === "DELETE") {
    receipts.delete(date);
    return new Response(null, { status: 204 });
  }
  assert.equal(method, "PATCH");
  Object.assign(receipt, JSON.parse(body));
  return Response.json(receipt);
});

const { dispatchTaskReminders, getPushConfig, isReminderCronAuthorized, parseBrowserSubscription } =
  await import("../app/lib/task-push.ts");
const { reminderSchedule, reminderReturnHref } = await import("../app/lib/item-reminders.ts");
const config = getPushConfig();
assert.ok(config);
assert.equal(isReminderCronAuthorized(`Bearer ${config.cronSecret}`, config.cronSecret), true);
assert.equal(isReminderCronAuthorized(null, config.cronSecret), false);
assert.deepEqual(parseBrowserSubscription(subscription), subscription);
for (const endpoint of ["https://fcm.googleapis.com.example.test/fcm/send/token", `\n${subscription.endpoint}`, `${subscription.endpoint}\n`]) {
  assert.equal(parseBrowserSubscription({ ...subscription, endpoint }), null);
}

function run(iso) {
  claimedAt = iso;
  return dispatchTaskReminders(config, new Date(iso));
}

assert.equal((await run("2026-11-30T11:59:00Z")).skipped, 1);
assert.equal(sends.length, 0);
const concurrent = await Promise.all(Array.from({ length: 3 }, () => run("2026-11-30T12:00:00Z")));
assert.equal(concurrent.reduce((total, result) => total + result.sent, 0), 1);
assert.equal(concurrent.reduce((total, result) => total + result.failed, 0), 0);
assert.deepEqual(sends, [{ count: 2, date: "2026-11-30" }]);
assert.equal((await run("2026-11-30T12:05:00Z")).skipped, 1);

taskCount = 0;
assert.equal((await run("2026-12-01T12:00:00Z")).skipped, 1);
assert.equal(receipts.has("2026-12-01"), false);
taskCount = 1;
pushStatus = 429;
assert.equal((await run("2026-12-01T12:05:00Z")).failed, 1);
assert.equal(receipts.has("2026-12-01"), false);
pushStatus = 200;
assert.equal((await run("2026-12-01T12:10:00Z")).sent, 1);

receipts.set("2026-12-02", { id: "stale-claim", sent: false, claimed_at: "2026-12-02 12:00:00Z" });
assert.equal((await run("2026-12-02T12:02:00Z")).skipped, 1);
assert.equal((await run("2026-12-02T12:10:00Z")).sent, 1);

candidate = {
  id: "event-record", client_id: "event-client", description: "Reunión de seguimiento", kind: "event",
  event_date: "2026-12-03", start_time: "08:45", remind_at: "2026-12-03 11:30:00.000Z",
  reminder: { anchor: "start", minutesBefore: 15, timeZone: "America/Argentina/Buenos_Aires" },
};
assert.equal((await run("2026-12-03T11:29:00Z")).sent, 0);
stillCurrent = false;
assert.equal((await run("2026-12-03T11:30:00Z")).sent, 0, "a canceled reminder must be rechecked before sending");
stillCurrent = true;
const overlappingItems = await Promise.all(Array.from({ length: 3 }, () => run("2026-12-03T11:35:00Z")));
assert.equal(overlappingItems.reduce((total, result) => total + result.sent, 0), 1, "one individual send before the daily summary");
assert.equal(overlappingItems.reduce((total, result) => total + result.failed, 0), 0);
assert.equal(sends.at(-1).href, "/planificacion?vista=calendario&evento=event-client");
assert.equal(sends.at(-1).body, "Reunión de seguimiento");
assert.equal((await run("2026-12-03T11:40:00Z")).sent, 0, "a delivered reminder must not repeat");
candidate = { ...candidate, client_id: "never-delivered", remind_at: "2026-12-03 11:31:00.000Z" };
assert.equal((await run("2026-12-03T11:45:00Z")).sent, 0, "a reminder must not send once the event has started");

const zone = "America/New_York";
assert.equal(reminderSchedule({ anchor: "date", time: "02:30", daysOffset: 0, timeZone: zone }, { date: "2026-03-08" }).scheduledAt,
  Date.parse("2026-03-08T07:30:00Z"), "a skipped local hour moves forward");
assert.equal(reminderSchedule({ anchor: "date", time: "01:30", daysOffset: 0, timeZone: zone }, { date: "2026-11-01" }).scheduledAt,
  Date.parse("2026-11-01T05:30:00Z"), "a repeated local hour uses its first occurrence");
assert.equal(reminderSchedule({ anchor: "start", minutesBefore: 1440, timeZone: zone }, { start: "2026-03-08", startTime: "09:00" }).scheduledAt,
  Date.parse("2026-03-07T14:00:00Z"), "the prior day uses the same wall clock time across DST");
assert.equal(reminderReturnHref("payment", "1"), "/finanzas?pago=1");
assert.equal(reminderReturnHref("https://example.test", "1"), undefined);

pushStatus = 410;
assert.equal((await run("2026-12-03T12:00:00Z")).expired, 1);
assert.equal(deviceEnabled, false);

const handlers = new Map();
let displayed;
let opened;
let work;
const waitUntil = (promise) => { work = promise; };
runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
  URL,
  self: {
    location: { origin: "https://epixodo.test" },
    addEventListener: (name, listener) => handlers.set(name, listener),
    registration: { showNotification: async (title, options) => { displayed = { title, ...options }; } },
  },
  clients: { matchAll: async () => [], openWindow: async (url) => { opened = url; } },
});
handlers.get("push")({ data: { json: () => ({ count: 2, date: "2026-12-03" }) }, waitUntil });
await work;
assert.equal(displayed.title, "Tus tareas de hoy");
handlers.get("notificationclick")({ notification: { ...displayed, close() {} }, waitUntil });
await work;
assert.equal(opened, "https://epixodo.test/hoy");
const eventPush = sends.find(({ href }) => href);
handlers.get("push")({ data: { json: () => eventPush }, waitUntil });
await work;
assert.equal(displayed.body, "Reunión de seguimiento");
handlers.get("notificationclick")({ notification: { ...displayed, close() {} }, waitUntil });
await work;
assert.equal(opened, "https://epixodo.test/planificacion?vista=calendario&evento=event-client");
handlers.get("notificationclick")({ notification: { data: { href: "https://external.test/planificacion" }, close() {} }, waitUntil });
await work;
assert.equal(opened, "https://epixodo.test/hoy");
console.log("Daily and individual Web Push passed with local times, scoped tasks, cancellation, deduplication, retries, and valid notification links.");
