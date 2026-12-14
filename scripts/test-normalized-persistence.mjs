import assert from "node:assert/strict";
import { reconcileWorkspace } from "../app/lib/workspace-reconciliation.ts";
import { changeWorkspace, workspaceInput } from "../app/lib/mcp-workspace.ts";
import { emptyWorkspace } from "../app/lib/tasks.ts";
import {
  getNormalizedWorkspace,
  saveNormalizedWorkspace,
} from "../app/lib/pocketbase-normalized.ts";

const owner = "owner-1";
const db = new Map();
let nextId = 1;
let failingCollection = null;

const request = async (path, options = {}) => {
  const url = new URL(path, "http://pocketbase.local");
  const match = url.pathname.match(/^\/api\/collections\/([^/]+)\/records(?:\/([^/]+))?$/);
  if (!match) throw new Error(`Unexpected fake request: ${path}`);
  const collection = decodeURIComponent(match[1]);
  const recordId = match[2] ? decodeURIComponent(match[2]) : null;
  const records = db.get(collection) ?? [];
  db.set(collection, records);
  if (options.method === "POST" || options.method === "PATCH") {
    if (failingCollection === collection) throw new Error(`Injected ${collection} failure`);
    const now = "2026-07-26 12:00:00.000Z";
    if (options.method === "POST") {
      const record = { id: `record-${nextId++}`, created: now, updated: now, ...options.body };
      records.push(record);
      return record;
    }
    const record = records.find((item) => item.id === recordId);
    if (!record) throw new Error(`Missing fake record ${collection}/${recordId}`);
    Object.assign(record, options.body, { updated: now });
    return record;
  }
  if (options.method === "DELETE") {
    const index = records.findIndex((item) => item.id === recordId);
    if (index >= 0) records.splice(index, 1);
    return null;
  }
  const filter = decodeURIComponent(url.searchParams.get("filter") || "");
  const ownerMatch = filter.match(/owner = "([^"]+)"/);
  const statusMatch = filter.match(/migration_status = "([^"]+)"/);
  const items = records.filter((item) =>
    (!ownerMatch || item.owner === ownerMatch[1]) &&
    (!statusMatch || item.migration_status === statusMatch[1]),
  );
  return { page: 1, totalPages: 1, totalItems: items.length, items };
};

const timestamp = "2026-07-26T12:00:00.000Z";
const workspace = {
  idealDayGoals: [
    { id: "ideal-goal-1", date: "2026-11-06", title: "Leer", notes: "Un capítulo", completed: false, createdAt: timestamp, updatedAt: timestamp },
    { id: "ideal-goal-2", date: "2026-11-07", title: "Caminar", notes: "", completed: true, createdAt: timestamp, updatedAt: timestamp },
  ],
  subjects: [
    { id: "subject-1", name: "Trabajo", parentSubjectId: null, horizon: "short", createdAt: timestamp, updatedAt: timestamp },
    { id: "subject-2", name: "Respuesta pendiente", parentSubjectId: null, horizon: "waiting_response", createdAt: timestamp, updatedAt: timestamp },
    { id: "subject-3", name: "Seguimiento al día", parentSubjectId: null, horizon: "up_to_date", createdAt: timestamp, updatedAt: timestamp },
    { id: "subject-4", name: "Trabajo activo", parentSubjectId: null, horizon: "working", createdAt: timestamp, updatedAt: timestamp },
    { id: "subject-5", name: "Cierre del asunto", parentSubjectId: null, horizon: "closure", createdAt: timestamp, updatedAt: timestamp },
  ],
  deliverables: [{ id: "deliverable-1", subjectId: "subject-1", name: "Informe final", description: "Documento revisado y listo para entregar.", createdAt: timestamp, updatedAt: timestamp }],
  phases: [{ id: "phase-1", subjectId: "subject-1", name: "Inicio", plannedStart: "2026-07-26", executedStart: null, plannedEnd: null, executedEnd: null, order: 0, createdAt: timestamp, updatedAt: timestamp }],
  subjectEvents: [
    { id: "event-1", subjectId: "subject-1", phaseId: "phase-1", kind: "deadline", description: "Entrega", date: "2026-07-31", startTime: null, endTime: null, createdAt: timestamp, updatedAt: timestamp },
    { id: "event-2", subjectId: "subject-1", phaseId: null, kind: "event", description: "Reunión", date: "2026-07-31", startTime: "09:30", endTime: "10:45", createdAt: timestamp, updatedAt: timestamp },
  ],
  tasks: [{
    id: "task-1",
    title: "Registrar gasto de Uber al Nodo",
    notes: "Capturado por voz.",
    status: "pending",
    subjectIds: ["subject-1"],
    phaseId: "phase-1",
    deliverableId: "deliverable-1",
    parentTaskId: null,
    hacerEl: "2026-07-26",
    venceEl: "2026-07-31",
    priority: "high",
    aiSuggestion: {
      type: "finance_entry",
      kind: "expense",
      description: "Viaje en Uber desde casa hasta el Nodo",
      amountMinor: 310000,
      currency: "ARS",
      category: "Transporte",
      date: "2026-07-26",
      origin: "Casa",
      destination: "El Nodo",
    },
    completedAt: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  }],
  expectations: [{ id: "expectation-1", title: "Llegan dos compras de Mercado Libre", notes: "Revisar la entrega.", expectedDate: "2026-07-28", quantity: 2, source: "Mercado Libre", status: "pending", resolvedAt: null, createdAt: timestamp, updatedAt: timestamp }],
  financeAccounts: [{ id: "account-1", name: "Banco", type: "bank", currency: "ARS", openingBalanceMinor: 10000, createdAt: timestamp, updatedAt: timestamp }],
  financeEntries: [{ id: "entry-1", accountId: "account-1", kind: "expense", date: "2026-07-26", description: "Compra", amountMinor: 1500, category: "Casa", createdAt: timestamp, updatedAt: timestamp }],
  financeDuePayments: [{ id: "due-1", accountId: null, description: "Internet", amountMinor: 2000, currency: "ARS", dueDate: "2026-07-30", category: "Servicios", status: "pending", paidAt: null, createdAt: timestamp, updatedAt: timestamp }],
  nutritionProfile: { energyGoalKcalMilli: null, proteinGoalGramsMilli: 100000, carbsGoalGramsMilli: null, fatGoalGramsMilli: null, fiberGoalGramsMilli: null, waterGoalMl: 2000, preferences: ["simple"], allergies: [], intolerances: [], updatedAt: timestamp },
  nutritionFoods: [{ id: "food-1", name: "Manzana", referenceQuantityMilli: 100000, unit: "g", energyKcalMilli: 52000, proteinGramsMilli: 300, carbsGramsMilli: 14000, fatGramsMilli: 200, fiberGramsMilli: 2400, createdAt: timestamp, updatedAt: timestamp }],
  nutritionRecipes: [{ id: "recipe-1", name: "Ensalada", servingsMilli: 1000, ingredients: [{ id: "ingredient-1", foodId: "food-1", quantityMilli: 100000 }], createdAt: timestamp, updatedAt: timestamp }],
  nutritionPlanItems: [{ id: "plan-1", date: "2026-07-26", mealType: "lunch", sourceType: "recipe", sourceId: "recipe-1", servingsMilli: 1000, createdAt: timestamp, updatedAt: timestamp }],
  nutritionIntakeEntries: [{ id: "intake-1", date: "2026-07-26", mealType: "lunch", description: "Ensalada", quantityMilli: 1000, unitLabel: "porción", energyKcalMilli: 52000, proteinGramsMilli: 300, carbsGramsMilli: 14000, fatGramsMilli: 200, fiberGramsMilli: 2400, sourceType: "recipe", sourceId: "recipe-1", planItemId: "plan-1", createdAt: timestamp, updatedAt: timestamp }],
  nutritionHydrationEntries: [{ id: "water-1", date: "2026-07-26", amountMl: 500, createdAt: timestamp, updatedAt: timestamp }],
  nutritionShoppingLists: [{ id: "shopping-1", name: "Semana", startDate: "2026-07-26", endDate: "2026-08-01", items: [{ id: "item-1", foodId: "food-1", label: "Manzana", quantityMilli: 100000, unit: "g", checked: false, manual: false }], createdAt: timestamp, updatedAt: timestamp }],
  locationEntries: [{ id: "location-1", date: "2026-07-26", startTime: "08:00", endTime: "09:00", plannedLocation: "Oficina", actualLocation: "", notes: "", createdAt: timestamp, updatedAt: timestamp }],
};

let fromAgent = emptyWorkspace();
const changes = [];
for (const [section, value] of Object.entries(workspace)) {
  for (const row of Array.isArray(value) ? value : [value]) {
    const { id, createdAt, updatedAt, ...fields } = row;
    const args = workspaceInput.parse({ section, action: "create", id, fields });
    fromAgent = changeWorkspace(fromAgent, args, createdAt ?? updatedAt).workspace;
    changes.push(args);
  }
}
assert.deepEqual(fromAgent, workspace, "the agent can populate every personal workspace section");
for (const args of changes.reverse()) {
  fromAgent = changeWorkspace(fromAgent, { ...args, action: "delete" }).workspace;
}
assert.deepEqual(fromAgent, emptyWorkspace());
await saveNormalizedWorkspace(request, owner, workspace);
const loaded = await getNormalizedWorkspace(request, owner);
assert.deepEqual(loaded, workspace);
const expense = { platform: "PedidosYa", channel: "Mercado Pago", method: "Visa", recipient: "", feeMinor: 100 };
const detailed = changeWorkspace(loaded, {
  section: "financeEntries", action: "update", id: "entry-1", fields: { expense },
}).workspace;
await saveNormalizedWorkspace(request, owner, detailed);
assert.deepEqual(db.get("finance_entries")[0].expense_details, expense);
assert.deepEqual((await getNormalizedWorkspace(request, owner)).financeEntries, detailed.financeEntries);
await saveNormalizedWorkspace(request, owner, workspace);
assert.equal(db.get("finance_entries")[0].expense_details, null);
assert.deepEqual((await getNormalizedWorkspace(request, owner)).financeEntries, loaded.financeEntries);
const pending = { ...loaded, tasks: [{ ...loaded.tasks[0], notes: "Edición local" }] };
const remoteChanges = {
  ...loaded,
  tasks: [
    { ...loaded.tasks[0], priority: "low" },
    { ...loaded.tasks[0], id: "from-another-device", aiSuggestion: null },
  ],
};
const reconciled = reconcileWorkspace(loaded, pending, remoteChanges);
assert.deepEqual(reconciled.tasks, [
  { ...pending.tasks[0], priority: "low" }, remoteChanges.tasks[1],
]);
assert.equal(reconcileWorkspace(loaded, loaded, remoteChanges), remoteChanges);
const alreadySaved = structuredClone(reconciled);
assert.equal(reconcileWorkspace(loaded, pending, alreadySaved), alreadySaved, "skip a redundant PUT after losing the response");
assert.deepEqual(reconcileWorkspace(loaded, { ...pending, tasks: [] }, remoteChanges).tasks, [remoteChanges.tasks[1]]);
assert.equal(db.get("ideal_day_goals")[0].goal_date, "2026-11-06");
assert.equal(loaded.idealDayGoals[1].completed, true);
assert.equal(db.get("subject_events").find((item) => item.client_id === "event-2").start_time, "09:30");
assert.equal(db.get("subject_events").find((item) => item.client_id === "event-2").end_time, "10:45");
assert.equal(loaded.tasks[0].notes, "Capturado por voz.", "suggestion metadata must stay hidden from task notes");
assert.equal(loaded.tasks[0].aiSuggestion.amountMinor, 310000, "AI expense suggestion must survive persistence");
assert.equal(loaded.expectations[0].status, "pending", "expectations must survive without becoming tasks");
assert.equal(loaded.tasks.some((item) => item.id === "expectation-1"), false, "expectations must not leak into task views");
assert.equal(loaded.phases[0].order, 0, "zero-based phase order must survive");
assert.equal(loaded.tasks[0].deliverableId, "deliverable-1", "task deliverable relation must survive");
assert.equal(loaded.deliverables[0].description, "Documento revisado y listo para entregar.");
assert.equal(loaded.nutritionProfile.energyGoalKcalMilli, null, "nullable goals must survive");
assert.equal(loaded.subjects[1].horizon, "waiting_response", "waiting-response horizon must survive");
assert.equal(loaded.subjects[2].horizon, "up_to_date", "up-to-date horizon must survive");
assert.equal(loaded.subjects[3].horizon, "working", "working horizon must survive");
assert.equal(loaded.subjects[4].horizon, "closure", "closure horizon must survive");

const countsAfterFirstSave = Object.fromEntries([...db].map(([name, records]) => [name, records.length]));
await saveNormalizedWorkspace(request, owner, workspace);
assert.deepEqual(Object.fromEntries([...db].map(([name, records]) => [name, records.length])), countsAfterFirstSave, "idempotent save must not duplicate records");

db.get("subjects").push({ id: "foreign-record", owner: "owner-2", client_id: "foreign-subject", name: "Foreign", horizon: "none", created: timestamp, updated: timestamp });
assert.equal((await getNormalizedWorkspace(request, owner)).subjects.some((item) => item.id === "foreign-subject"), false, "owner filter must exclude foreign records");

const nextWorkspace = structuredClone(workspace);
nextWorkspace.idealDayGoals = nextWorkspace.idealDayGoals.filter((goal) => goal.id !== "ideal-goal-1");
nextWorkspace.idealDayGoals[0].title = "Caminar por el parque";
nextWorkspace.idealDayGoals[0].completed = false;
nextWorkspace.locationEntries = [];
nextWorkspace.tasks.push({
  ...nextWorkspace.tasks[0],
  id: "task-2", title: "Tarea revisada", subjectIds: [], phaseId: null, deliverableId: null,
  hacerEl: null, venceEl: null, aiSuggestion: null, inboxReviewed: true,
});
failingCollection = "tasks";
await assert.rejects(() => saveNormalizedWorkspace(request, owner, nextWorkspace), /Injected tasks failure/);
assert.equal(db.get("location_entries").some((item) => item.client_id === "location-1"), true, "a failed upsert must not delete stale records");
assert.equal(db.get("ideal_day_goals").some((item) => item.client_id === "ideal-goal-1"), true, "a failed save must not delete goals");

failingCollection = null;
await saveNormalizedWorkspace(request, owner, nextWorkspace);
assert.equal(db.get("location_entries").some((item) => item.client_id === "location-1"), false, "successful retry must delete stale records");
const afterRetry = await getNormalizedWorkspace(request, owner);
assert.equal(afterRetry.tasks.length, 2);
assert.deepEqual(afterRetry.tasks.find(({ id }) => id === "task-2"), nextWorkspace.tasks[1]);
assert.equal(db.get("ideal_day_goals").some((item) => item.client_id === "ideal-goal-1"), false);
assert.deepEqual((await getNormalizedWorkspace(request, owner)).idealDayGoals, nextWorkspace.idealDayGoals);
db.get("ideal_day_goals").push({ id: "foreign-goal-record", owner: "owner-2", client_id: "foreign-goal", goal_date: "2026-11-07", title: "Private", completed: false });
await saveNormalizedWorkspace(request, owner, nextWorkspace);
assert.equal(db.get("ideal_day_goals").some((item) => item.client_id === "foreign-goal"), true, "saving must preserve another owner's goals");
assert.equal((await getNormalizedWorkspace(request, owner)).idealDayGoals.some((item) => item.id === "foreign-goal"), false);

nextWorkspace.subjectEvents[1].startTime = "11:00";
nextWorkspace.subjectEvents[1].endTime = "12:15";
await saveNormalizedWorkspace(request, owner, nextWorkspace);
assert.equal((await getNormalizedWorkspace(request, owner)).subjectEvents[1].endTime, "12:15");
assert.equal(db.get("subject_events").length, 2, "editing an event must keep its identity");
nextWorkspace.subjectEvents = nextWorkspace.subjectEvents.filter((item) => item.id !== "event-2");
await saveNormalizedWorkspace(request, owner, nextWorkspace);
assert.equal(db.get("subject_events").length, 1, "deleting a timed event preserves the deadline");
delete db.get("subject_events")[0].start_time;
delete db.get("subject_events")[0].end_time;
assert.equal((await getNormalizedWorkspace(request, owner)).subjectEvents[0].startTime, null, "legacy records load without time fields");

const datesReminder = { anchor: "date", time: "09:00", daysOffset: -1, timeZone: "UTC" };
const eventReminder = { anchor: "start", minutesBefore: 15, timeZone: "UTC" };
nextWorkspace.tasks[0].reminder = { ...datesReminder, anchor: "due" };
nextWorkspace.subjectEvents.push({ ...workspace.subjectEvents[1], reminder: eventReminder });
nextWorkspace.financeDuePayments[0].reminder = datesReminder;
nextWorkspace.expectations[0].reminder = { ...datesReminder, daysOffset: 1 };
await saveNormalizedWorkspace(request, owner, nextWorkspace);

const reminders = await getNormalizedWorkspace(request, owner);
assert.deepEqual(reminders.tasks.find(({ id }) => id === "task-1").reminder, nextWorkspace.tasks[0].reminder);
assert.deepEqual(reminders.subjectEvents.find(({ id }) => id === "event-2").reminder, eventReminder);
assert.deepEqual(reminders.financeDuePayments[0].reminder, datesReminder);
assert.deepEqual(reminders.expectations[0].reminder, nextWorkspace.expectations[0].reminder);
const sendAt = (collection, id) => db.get(collection).find((record) => record.client_id === id)?.remind_at;
assert.equal(sendAt("tasks", "task-1"), "2026-07-30T09:00:00.000Z");
assert.equal(sendAt("subject_events", "event-2"), "2026-07-31T09:15:00.000Z");
assert.equal(sendAt("finance_due_payments", "due-1"), "2026-07-29T09:00:00.000Z");
assert.equal(sendAt("tasks", "expectation-1"), "2026-07-29T09:00:00.000Z");

nextWorkspace.tasks[0].status = "completed";
nextWorkspace.financeDuePayments[0].status = "paid";
nextWorkspace.expectations[0].status = "occurred";
const moved = nextWorkspace.subjectEvents.find(({ id }) => id === "event-2");
moved.startTime = "10:00";
await saveNormalizedWorkspace(request, owner, nextWorkspace);
assert.equal(sendAt("tasks", "task-1"), "");
assert.equal(sendAt("finance_due_payments", "due-1"), "");
assert.equal(sendAt("tasks", "expectation-1"), "");
assert.equal(sendAt("subject_events", "event-2"), "2026-07-31T09:45:00.000Z");

console.log("Normalized persistence tests passed");
