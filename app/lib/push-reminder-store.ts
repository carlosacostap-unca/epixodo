import { createHash } from "node:crypto";
import { pocketBaseRequest } from "./pocketbase-server";

export const pushDevicesCollection = "task_push_devices";
export const pushDeliveriesCollection = "task_push_deliveries";
export const itemPushDeliveriesCollection = "item_push_deliveries";
export const pushSettingsCollection = "task_push_settings";
export const pushSettingsId = "taskpushconfig1";
export const pushDeviceCookie = "epixodo_push_device";
export const pushDeviceCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
  maxAge: 365 * 24 * 60 * 60,
} as const;

export type BrowserPushSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

export type PushDevice = {
  id: string;
  owner: string;
  endpoint: string;
  p256dh: string;
  auth_secret: string;
  time_zone: string;
};

type Delivery = { id: string; sent: boolean; claimed_at: string };
type PushSettings = { vapid_subject: string; vapid_public_key: string; vapid_private_key: string };

const devicesPath = `/api/collections/${pushDevicesCollection}/records`;
const settingsPath = `/api/collections/${pushSettingsCollection}/records/${pushSettingsId}`;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

async function findRecord<T>(path: string, filter: string) {
  const query = new URLSearchParams({ perPage: "1", skipTotal: "true", filter });
  const result = await pocketBaseRequest<{ items: T[] }>(`${path}?${query}`);
  return result.items[0] ?? null;
}

function isPocketBaseError(error: unknown, status: number) {
  return error instanceof Error && error.message.startsWith(`PocketBase ${status}:`);
}

export async function loadPushSettings() {
  try {
    return await pocketBaseRequest<PushSettings>(`${settingsPath}?fields=vapid_subject,vapid_public_key,vapid_private_key`);
  } catch (error) {
    if (isPocketBaseError(error, 404)) return null;
    throw error;
  }
}

export async function markReminderRunSuccessful() {
  await pocketBaseRequest(`${settingsPath}?fields=id`, {
    method: "PATCH", body: { last_success_at: new Date().toISOString() },
  });
}

async function deleteRecord(path: string, id: string) {
  try {
    await pocketBaseRequest(`${path}/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (error) {
    if (!isPocketBaseError(error, 404)) throw error;
  }
}

export async function getPushDevice(key: string | undefined) {
  if (!key || !/^[a-f0-9]{64}$/.test(key)) return null;
  return findRecord<PushDevice>(devicesPath, `device_hash = "${hash(key)}"`);
}

export async function removePushDevice(key: string | undefined, owner?: string) {
  const device = await getPushDevice(key);
  if (device && (owner === undefined || owner === device.owner)) await deleteExpiredDevice(device.id);
}

export function deleteExpiredDevice(id: string) {
  return deleteRecord(devicesPath, id);
}

export async function savePushDevice(owner: string, sub: BrowserPushSubscription, zone: string, previousKey?: string, allowTransfer = true) {
  const key = hash(`${sub.endpoint}\n${sub.keys.auth}`);
  const endpointHash = hash(sub.endpoint);
  const findEndpoint = () => findRecord<PushDevice>(devicesPath, `endpoint_hash = "${endpointHash}"`);
  const body = {
    owner, endpoint: sub.endpoint, endpoint_hash: endpointHash, device_hash: hash(key),
    p256dh: sub.keys.p256dh, auth_secret: sub.keys.auth, time_zone: zone,
  };

  async function update(device: PushDevice) {
    if (!allowTransfer && device.owner !== owner) return false;
    if (device.auth_secret !== sub.keys.auth || device.p256dh !== sub.keys.p256dh) return false;
    if (device.owner !== owner || device.time_zone !== zone) {
      await pocketBaseRequest(`${devicesPath}/${encodeURIComponent(device.id)}`, { method: "PATCH", body });
    }
    return true;
  }

  const existing = await findEndpoint();
  if (existing) {
    if (!await update(existing)) return null;
  } else {
    try {
      await pocketBaseRequest(devicesPath, { method: "POST", body });
    } catch (error) {
      if (!isPocketBaseError(error, 400)) throw error;
      const concurrent = await findEndpoint();
      if (!concurrent) throw error;
      if (!await update(concurrent)) return null;
    }
  }

  if (previousKey && previousKey !== key) await removePushDevice(previousKey);
  return key;
}

export async function listPushDevices(afterId: string) {
  const query = new URLSearchParams({ perPage: "100", skipTotal: "true", sort: "id" });
  const allowed = "owner.block_workspace = false";
  query.set("filter", afterId ? `id > "${afterId}" && ${allowed}` : allowed);
  const { items } = await pocketBaseRequest<{ items: PushDevice[] }>(`${devicesPath}?${query}`);
  return items;
}

export function isDeliveryClaimed(delivery: Delivery | null, now: Date) {
  if (!delivery) return false;
  const claimedAt = Date.parse(delivery.claimed_at.replace(" ", "T"));
  return delivery.sent || claimedAt > now.getTime() - 5 * 60_000;
}

function deliveryClaims(collection: string, field: string) {
  const path = `/api/collections/${collection}/records`;
  const find = (deviceId: string, key: string) => findRecord<Delivery>(path, `device = "${deviceId}" && ${field} = "${key}"`);
  const release = (id: string) => deleteRecord(path, id);

  return {
    find,
    release,
    async claim(deviceId: string, key: string, stale: Delivery | null) {
      if (stale) await release(stale.id);
      // The unique index elects one sender across concurrent cron requests.
      try {
        return await pocketBaseRequest<Delivery>(path, { method: "POST", body: { device: deviceId, [field]: key } });
      } catch (error) {
        if (!isPocketBaseError(error, 400)) throw error;
        if (await find(deviceId, key)) return null;
        throw error;
      }
    },
    markSent(id: string) {
      return pocketBaseRequest(`${path}/${encodeURIComponent(id)}`, { method: "PATCH", body: { sent: true } });
    },
  };
}

export const dailyDeliveryClaims = deliveryClaims(pushDeliveriesCollection, "reminder_date");
export const itemDeliveryClaims = deliveryClaims(itemPushDeliveriesCollection, "dispatch_key");
