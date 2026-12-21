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
const report = { name: "practice_report", type: "json", required: false, maxSize: 4096 };
let collection;
try {
  collection = await pocketBaseRequest("/api/collections/" + name);
} catch (error) {
  if (!error.message.startsWith("PocketBase 404:")) throw error;
  collection = await pocketBaseRequest("/api/collections", {
    method: "POST", body: { name, type: "base", fields: [...fields, report], indexes, ...rules },
  });
}
const normalize = index => index.toLowerCase().replace(/[\s`";]+/g, "");
function verify(schema, expected) {
  for (const field of expected) {
    const actual = schema.fields.find(f => f.name === field.name);
    if (!actual || Object.entries(field).some(([k,v]) => JSON.stringify(actual[k]) !== JSON.stringify(v))) {
      throw new Error("Campo incompatible en Bajo: " + field.name);
    }
  }
  if (schema.type !== "base" || Object.keys(rules).some(k => schema[k] !== null) ||
      indexes.some(index => !schema.indexes.map(normalize).includes(normalize(index)))) {
    throw new Error("Revisá las reglas privadas y los índices de Bajo.");
  }
}
verify(collection, fields);
if (!collection.fields.some(f => f.name === report.name)) {
  const path = "/api/collections/" + collection.id;
  await pocketBaseRequest(path, { method: "PATCH", body: { fields: [...collection.fields, report] } });
  const updated = await pocketBaseRequest(path);
  verify(updated, collection.fields);
  if (JSON.stringify(updated.indexes) !== JSON.stringify(collection.indexes)) throw new Error("Cambiaron los índices de Bajo.");
  collection = updated;
}
verify(collection, [...fields, report]);
console.log("Esquema de Bajo verificado.");
