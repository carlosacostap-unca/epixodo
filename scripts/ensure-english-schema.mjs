import { pocketBaseRequest } from "../app/lib/pocketbase-server.ts";
import { goal } from "../app/modules/english/day.ts";

const users = await pocketBaseRequest("/api/collections/" + encodeURIComponent(process.env.POCKETBASE_USERS_COLLECTION || "users"));
const name = "english_practice_days";
const fields = [
  { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
  { name: "practice_date", type: "text", required: true, pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$", max: 10 },
  { name: "revision", type: "text", required: true, min: 36, max: 36 },
  { name: "active_seconds", type: "number", onlyInt: true, min: 0, max: goal },
  { name: "voice_turns", type: "number", onlyInt: true, min: 0, max: 10000 },
  { name: "progress", type: "json", required: true, maxSize: 8192 },
  { name: "updated", type: "autodate", onCreate: true, onUpdate: true },
];
const indexes = ["CREATE UNIQUE INDEX idx_english_owner_day ON english_practice_days (owner, practice_date)"];
const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
await ensure(name, fields, indexes);
await ensure("english_daily_plans", [
  fields[0], fields[1],
  { name: "plan", type: "json", required: true, maxSize: 32768 },
], ["CREATE UNIQUE INDEX idx_english_plan_day ON english_daily_plans (owner, practice_date)"]);
await ensure("english_live_calls", [
  fields[0], fields[1],
  { name: "call_key", type: "text", required: true, min: 36, max: 36 },
  { name: "lesson", type: "text", required: true, max: 60 },
  { name: "summary", type: "json", required: true, maxSize: 131072 },
  { name: "next_due", type: "text", max: 10 },
  { name: "created", type: "autodate", onCreate: true, onUpdate: false },
], ["CREATE UNIQUE INDEX idx_english_call_key ON english_live_calls (owner, call_key)"]);
console.log("Esquema de Inglés verificado.");

async function ensure(name, fields, indexes) {
  let collection;
  try {
    collection = await pocketBaseRequest("/api/collections/" + name);
  } catch (error) {
    if (!error.message.startsWith("PocketBase 404:")) throw error;
    collection = await pocketBaseRequest("/api/collections", {
      method: "POST", body: { name, type: "base", fields, indexes, ...rules },
    });
  }
  for (const field of fields) {
    const actual = collection.fields.find(f => f.name === field.name);
    if (!actual || Object.entries(field).some(([k,v]) => actual[k] !== v)) {
      throw new Error("Campo incompatible en Inglés: " + field.name);
    }
  }
  if (collection.type !== "base" || Object.keys(rules).some(key => collection[key] !== null) ||
      !collection.indexes.includes(indexes[0])) throw new Error("Revisá los permisos y el índice de Inglés.");
}
