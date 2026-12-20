import { pocketBaseRequest } from "../app/lib/pocketbase-server.ts";
import { results } from "../app/modules/bass/practice.ts";
import { goal } from "../app/modules/bass/course.ts";
import { bassCollection as name } from "../app/modules/bass/store.ts";

const users = await pocketBaseRequest("/api/collections/" + encodeURIComponent(process.env.POCKETBASE_USERS_COLLECTION || "users"));
const fields = [
  { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
  { name: "session_key", type: "text", required: true, min: 36, max: 36 },
  { name: "practice_date", type: "text", required: true, pattern: "^[0-9]{4}-[0-9]{2}-[0-9]{2}$", max: 10 },
  { name: "lesson_id", type: "text", required: true, max: 80 },
  { name: "lesson_version", type: "number", onlyInt: true, required: true, min: 1 },
  { name: "active_seconds", type: "number", onlyInt: true, required: true, min: 1, max: goal },
  { name: "tempo_bpm", type: "number", onlyInt: true, required: true, min: 40, max: 200 },
  { name: "assessment", type: "select", required: true, maxSelect: 1, values: Object.keys(results) },
  { name: "notes", type: "text", max: 1000 },
  { name: "created", type: "autodate", onCreate: true, onUpdate: false },
];
const indexes = [
  "CREATE UNIQUE INDEX idx_bass_owner_key ON bass_practice_sessions (owner, session_key)",
  "CREATE INDEX idx_bass_owner_date ON bass_practice_sessions (owner, practice_date)",
];
const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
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
  if (!actual || Object.entries(field).some(([k,v]) => JSON.stringify(actual[k]) !== JSON.stringify(v))) {
    throw new Error("Campo incompatible en Bajo: " + field.name);
  }
}
const normalize = index => index.toLowerCase().replace(/[\s`";]+/g, "");
if (collection.type !== "base" || Object.keys(rules).some(k => collection[k] !== null) ||
    indexes.some(index => !collection.indexes.map(normalize).includes(normalize(index)))) {
  throw new Error("Revisá las reglas privadas y los índices de Bajo.");
}
console.log("Esquema de Bajo verificado.");
