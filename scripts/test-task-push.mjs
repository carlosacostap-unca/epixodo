import assert from "node:assert/strict";
import { createECDH, randomBytes } from "node:crypto";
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
const ok = (items) => Response.json({ items });
mock.method(globalThis, "fetch", async (url, { method, body }) => {
  assert.equal(url.origin, "https://pocketbase.test");
  const [, , , collection, , id] = url.pathname.split("/");
  const filter = url.searchParams.get("filter");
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
  assert.equal(collection, "task_push_deliveries");

  if (method === "POST") {
    const { device: ownerDevice, reminder_date: date } = JSON.parse(body);
    assert.equal(ownerDevice, device.id);
    if (receipts.has(date)) return Response.json({ message: "Duplicate claim" }, { status: 400 });
    const receipt = { id: `receipt-${++nextReceipt}`, sent: false, claimed_at: claimedAt };
    receipts.set(date, receipt);
    return Response.json(receipt);
  }
  if (method === "GET") {
    const fields = /^device = "testdevice00001" && reminder_date = "([\d-]+)"$/.exec(filter);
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
pushStatus = 410;
assert.equal((await run("2026-12-03T12:00:00Z")).expired, 1);
assert.equal(deviceEnabled, false);
console.log("Task push time zone, scoped tasks, deduplication, retries and expired subscription cleanup passed.");
