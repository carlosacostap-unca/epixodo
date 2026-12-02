import { createECDH, createHash, ECDH, timingSafeEqual } from "node:crypto";
import { sendNotification, WebPushError } from "web-push";
import { countTasksForReminder, getDueItemReminders, isItemReminderCurrent } from "./pocketbase-server";
import { itemReminderHref, reminderGraceMs } from "./item-reminders";
import {
  dailyDeliveryClaims, deleteExpiredDevice, isDeliveryClaimed, itemDeliveryClaims, listPushDevices, loadPushSettings,
  type BrowserPushSubscription, type PushDevice,
} from "./push-reminder-store";
export { parseReminderZone } from "./item-reminders";

export const reminderHour = 9;
const endpointPattern = /^https:\/\/fcm\.googleapis\.com\/fcm\/send\/[A-Za-z0-9_.:-]{1,1024}$/;

function base64Url(value: unknown, size: number) {
  if (typeof value !== "string" || value.length !== Math.ceil(size * 4 / 3) || !/^[\w-]+$/.test(value)) return null;
  const bytes = Buffer.from(value, "base64url");
  return bytes.length === size && bytes.toString("base64url") === value ? bytes : null;
}

export function parseBrowserSubscription(value: unknown): BrowserPushSubscription | null {
  if (typeof value !== "object" || value === null) return null;
  const { endpoint, keys } = value as Partial<BrowserPushSubscription>;
  if (typeof endpoint !== "string" || !endpointPattern.test(endpoint) || new URL(endpoint).href !== endpoint || !keys) return null;
  const point = base64Url(keys.p256dh, 65);
  if (point?.[0] !== 4 || !base64Url(keys.auth, 16)) return null;
  try {
    ECDH.convertKey(point, "prime256v1");
  } catch {
    return null;
  }
  return { endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } };
}

function validateVapidDetails(subject?: string, publicKey?: string, privateKey?: string) {
  if (!subject || !publicKey || !privateKey) return null;
  const privateBytes = base64Url(privateKey, 32);
  if (!privateBytes || !base64Url(publicKey, 65)) return null;
  try {
    const contact = new URL(subject);
    if (!["https:", "mailto:"].includes(contact.protocol) || !(contact.hostname || contact.pathname)) return null;
    const key = createECDH("prime256v1");
    key.setPrivateKey(privateBytes);
    if (key.getPublicKey().toString("base64url") !== publicKey) return null;
  } catch {
    return null;
  }
  return { subject, publicKey, privateKey };
}

export function getPushConfig() {
  const { VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, REMINDER_CRON_SECRET: cronSecret } = process.env;
  if (!cronSecret || cronSecret.length < 32) return null;
  const vapidDetails = validateVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  return vapidDetails ? { vapidDetails, cronSecret } : null;
}

export async function getScheduledVapidDetails() {
  const settings = await loadPushSettings();
  if (!settings) return null;
  const vapidDetails = validateVapidDetails(settings.vapid_subject, settings.vapid_public_key, settings.vapid_private_key);
  if (!vapidDetails) throw new Error("La configuración Web Push de PocketBase es inválida.");
  return vapidDetails;
}

export async function getSubscriptionVapidDetails() {
  const external = getPushConfig();
  if (external) return external.vapidDetails;
  return process.env.EPIXODO_BACKGROUND_TASKS === "1" ? getScheduledVapidDetails() : null;
}

export function isReminderCronAuthorized(header: string | null, secret: string) {
  if (!header) return false;
  const received = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

function localReminderTime(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const fields = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return { day: `${fields.year}-${fields.month}-${fields.day}`, hour: Number(fields.hour), minute: Number(fields.minute) };
}

type PushConfig = { vapidDetails: NonNullable<ReturnType<typeof validateVapidDetails>> };
type Outcome = "sent" | "skipped" | "expired";

const itemTitles = { task: "Recordatorio de tarea", event: "Recordatorio del calendario", payment: "Pago pendiente", expectation: "Seguimiento pendiente" };

export async function dispatchTaskReminders(config: PushConfig, now = new Date()) {
  const summary = { sent: 0, skipped: 0, expired: 0, failed: 0 };
  const counts = new Map<string, Promise<number>>();
  const dueByOwner = new Map<string, ReturnType<typeof getDueItemReminders>>();
  let cursor = "";

  async function sendDailyReminder(device: PushDevice, subscription: BrowserPushSubscription): Promise<Outcome> {
    const { day, hour, minute } = localReminderTime(now, device.time_zone);
    if (hour < reminderHour) return "skipped";
    const previous = await dailyDeliveryClaims.find(device.id, day);
    if (isDeliveryClaimed(previous, now)) return "skipped";

    const countKey = `${device.owner}/${day}`;
    const pending = counts.get(countKey) ?? countTasksForReminder(device.owner, day);
    counts.set(countKey, pending);
    const count = await pending;
    if (!count) return "skipped";

    return sendClaimed(device.id, subscription, dailyDeliveryClaims, day, previous, { count, date: day },
      `epixodo-${day}`, Math.min(6 * 3600, (1440 - hour * 60 - minute) * 60));
  }

  async function sendClaimed(
    deviceId: string,
    subscription: BrowserPushSubscription,
    claims: typeof dailyDeliveryClaims,
    key: string,
    previous: Awaited<ReturnType<typeof dailyDeliveryClaims.find>>,
    payload: object,
    topic: string,
    ttl: number,
    stillDue?: () => Promise<boolean>,
  ): Promise<Outcome> {
    const claim = await claims.claim(deviceId, key, previous);
    if (!claim) return "skipped";

    try {
      if (stillDue && !await stillDue()) {
        await claims.release(claim.id);
        return "skipped";
      }
      await sendNotification(subscription, JSON.stringify(payload), {
        vapidDetails: config.vapidDetails,
        timeout: 10_000,
        TTL: ttl,
        topic,
      });
    } catch (error) {
      if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
        await deleteExpiredDevice(deviceId);
        return "expired";
      }
      await claims.release(claim.id);
      throw error;
    }

    await claims.markSent(claim.id);
    return "sent";
  }

  async function track(send: () => Promise<Outcome>) {
    try {
      const outcome = await send();
      summary[outcome] += 1;
      return outcome;
    } catch {
      summary.failed += 1;
      return "failed";
    }
  }

  async function sendDeviceReminders(device: PushDevice) {
    const subscription = parseBrowserSubscription({
      endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth_secret },
    });
    if (!subscription) {
      await track(async () => { await deleteExpiredDevice(device.id); return "expired"; });
      return;
    }

    if (await track(() => sendDailyReminder(device, subscription)) === "expired") return;
    const pending = dueByOwner.get(device.owner) ?? getDueItemReminders(device.owner, now);
    dueByOwner.set(device.owner, pending);

    for (const item of await pending) {
      const ttl = Math.floor((Math.min(item.scheduledAt + reminderGraceMs, item.endsAt ?? Infinity) - now.getTime()) / 1000);
      if (ttl < 1) continue;
      const key = createHash("sha256").update(JSON.stringify([device.owner, item.kind, item.itemId, item.scheduledAt])).digest("hex");
      const outcome = await track(async () => {
        const previous = await itemDeliveryClaims.find(device.id, key);
        if (isDeliveryClaimed(previous, now)) return "skipped";
        const payload = {
          title: itemTitles[item.kind], body: item.title.slice(0, 180), href: itemReminderHref(item.kind, item.itemId), tag: key,
        };
        return sendClaimed(device.id, subscription, itemDeliveryClaims, key, previous, payload, key.slice(0, 32), ttl,
          () => isItemReminderCurrent(device.owner, item, now));
      });
      if (outcome === "expired") return;
    }
  }

  while (true) {
    const devices = await listPushDevices(cursor);
    if (!devices.length) return summary;
    cursor = devices[devices.length - 1].id;

    for (let offset = 0; offset < devices.length; offset += 8) {
      const results = await Promise.allSettled(devices.slice(offset, offset + 8).map(sendDeviceReminders));
      for (const result of results) {
        if (result.status === "rejected") summary.failed += 1;
      }
    }
    if (devices.length < 100) return summary;
  }
}
