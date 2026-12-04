import { pocketBaseRequest } from "../app/lib/pocketbase-server.ts";
import { reviewCollection } from "../app/lib/daily-review-store.ts";
import { answerLimit, reviewQuestions } from "../app/lib/daily-review.ts";

const users = await pocketBaseRequest(`/api/collections/${encodeURIComponent(process.env.POCKETBASE_USERS_COLLECTION || "users")}`);
const fields = [
  { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
  { name: "review_date", type: "text", required: true, pattern: "^\\d{4}-\\d{2}-\\d{2}$", max: 10 },
  ...reviewQuestions.map(({ field }) => ({ name: field, type: "text", required: false, max: answerLimit })),
];
const indexes = [`CREATE UNIQUE INDEX idx_daily_reviews_owner_date ON ${reviewCollection} (owner, review_date)`];
// Only authenticated application routes access these private journal records.
const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
let collection;
try {
  collection = await pocketBaseRequest(`/api/collections/${reviewCollection}`);
} catch (error) {
  if (!error.message.startsWith("PocketBase 404:")) throw error;
  collection = await pocketBaseRequest("/api/collections", {
    method: "POST", body: { name: reviewCollection, type: "base", fields, indexes, ...rules },
  });
}

const normalizeIndex = (value) => value.toLowerCase().replace(/[\s`";]+/g, "");
for (const expected of fields) {
  const actual = collection.fields.find(({ name }) => name === expected.name);
  if (!actual || Object.entries(expected).some(([key, value]) => actual[key] !== value)) {
    throw new Error(`Campo incompatible: ${reviewCollection}.${expected.name}`);
  }
}
if (Object.keys(rules).some((key) => collection[key] !== null) ||
    !collection.indexes.some((existing) => normalizeIndex(existing) === normalizeIndex(indexes[0]))) {
  throw new Error("Revisá las reglas de acceso y el índice único de los cierres diarios.");
}
console.log("La colección privada de cierres diarios está lista.");
