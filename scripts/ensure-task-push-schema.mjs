import { generateVAPIDKeys } from "web-push";
import { pocketBaseRequest } from "../app/lib/pocketbase-server.ts";
import { itemPushDeliveriesCollection, pushDeliveriesCollection, pushDevicesCollection, pushSettingsCollection, pushSettingsId } from "../app/lib/push-reminder-store.ts";

const usersName = process.env.POCKETBASE_USERS_COLLECTION || "users";
const users = await pocketBaseRequest(`/api/collections/${encodeURIComponent(usersName)}`);
const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };

const text = (name, max) => ({ name, type: "text", required: true, max });
const relation = (name, collectionId) => ({ name, type: "relation", collectionId, required: true, maxSelect: 1, cascadeDelete: true });

const devices = await ensureCollection(pushDevicesCollection, [
  relation("owner", users.id),
  text("endpoint", 1100), text("endpoint_hash", 64), text("device_hash", 64),
  text("p256dh", 87), text("auth_secret", 22), text("time_zone", 80),
], [
  "CREATE UNIQUE INDEX `idx_task_push_devices_endpoint` ON `task_push_devices` (`endpoint_hash`)",
  "CREATE UNIQUE INDEX `idx_task_push_devices_device` ON `task_push_devices` (`device_hash`)",
]);

await ensureCollection(pushDeliveriesCollection, [
  relation("device", devices.id),
  text("reminder_date", 10),
  { name: "claimed_at", type: "autodate", onCreate: true, onUpdate: false },
  { name: "sent", type: "bool" },
], [
  "CREATE UNIQUE INDEX `idx_task_push_deliveries_date` ON `task_push_deliveries` (`device`, `reminder_date`)",
]);

await ensureCollection(itemPushDeliveriesCollection, [
  relation("device", devices.id),
  text("dispatch_key", 64),
  { name: "claimed_at", type: "autodate", onCreate: true, onUpdate: false },
  { name: "sent", type: "bool" },
], [
  "CREATE UNIQUE INDEX `idx_item_push_deliveries_key` ON `item_push_deliveries` (`device`, `dispatch_key`)",
]);

for (const name of ["tasks", "subject_events", "finance_due_payments"]) await ensureItemFields(name);

await ensureCollection(pushSettingsCollection, [
  text("vapid_subject", 200), text("vapid_public_key", 87), text("vapid_private_key", 43),
  { name: "last_success_at", type: "date", required: false },
], []);

console.log("Colecciones de recordatorios listas en PocketBase.");

const subject = process.argv[2];
if (subject) await configureScheduler(subject);

function normalizeIndex(index) {
  return index.toLowerCase().replace(/[\s`";]+/g, "");
}

async function ensureItemFields(name) {
  const path = `/api/collections/${name}`;
  const collection = await pocketBaseRequest(path);
  const desired = [
    { name: "reminder", type: "json", required: false },
    { name: "remind_at", type: "date", required: false },
  ];
  const missing = desired.filter((definition) => {
    const field = collection.fields.find(({ name }) => name === definition.name);
    if (!field) return true;
    if (field.type !== definition.type || field.required) throw new Error(`Campo incompatible en ${name}.${field.name}.`);
    return false;
  });
  const index = `CREATE INDEX \`idx_${name}_owner_remind_at\` ON \`${name}\` (\`owner\`, \`remind_at\`)`;
  const hasIndex = collection.indexes.some((existing) => normalizeIndex(existing) === normalizeIndex(index));
  if (!missing.length && hasIndex) return;
  await pocketBaseRequest(path, {
    method: "PATCH",
    body: { fields: [...collection.fields, ...missing], indexes: hasIndex ? collection.indexes : [...collection.indexes, index] },
  });
}

async function configureScheduler(contact) {
  const url = new URL(contact);
  if (!["https:", "mailto:"].includes(url.protocol) || !(url.hostname || url.pathname)) {
    throw new Error("Indicá un contacto VAPID con mailto: o https:.");
  }

  const path = `/api/collections/${pushSettingsCollection}/records`;
  try {
    await pocketBaseRequest(`${path}/${pushSettingsId}?fields=id`);
    console.log("Se conservaron las claves Web Push existentes.");
  } catch (error) {
    if (!error.message.startsWith("PocketBase 404:")) throw error;
    const { publicKey, privateKey } = generateVAPIDKeys();
    await pocketBaseRequest(`${path}?fields=id`, {
      method: "POST",
      body: { id: pushSettingsId, vapid_subject: contact, vapid_public_key: publicKey, vapid_private_key: privateKey },
    });
    console.log("Claves Web Push guardadas en la colección privada de PocketBase.");
  }
}

async function ensureCollection(name, fields, indexes) {
  const path = `/api/collections/${name}`;
  let existing;
  try {
    existing = await pocketBaseRequest(path);
  } catch (error) {
    if (String(error.message).startsWith("PocketBase 404:")) {
      return pocketBaseRequest("/api/collections", { method: "POST", body: { type: "base", name, ...rules, fields, indexes } });
    }
    throw error;
  }

  const hasFields = fields.every((field) => existing.fields.some((saved) => (
    saved.name === field.name && Object.entries(field).every(([key, value]) => saved[key] === value)
  )));
  const hasIndexes = indexes.every((index) => existing.indexes.some((saved) => normalizeIndex(saved) === normalizeIndex(index)));
  const hasRules = Object.keys(rules).every((rule) => existing[rule] === null);
  if (!hasFields || !hasIndexes || !hasRules) throw new Error(`La colección ${name} tiene una definición incompatible.`);
  return existing;
}
