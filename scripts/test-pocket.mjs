import assert from "node:assert/strict";
import { pocketCards, practiceCards } from "../app/modules/pocket/cards.ts";
import { normalizeTaskDraft, updateTaskStatus } from "../app/lib/tasks.ts";

const day = "2026-09-15";
const now = new Date(day + "T12:00:00").getTime();
const task = (title, fields = {}) => ({ ...normalizeTaskDraft({ title, ...fields }), id: title });
const tasks = [
  task("mañana", { hacerEl: "2026-09-16" }),
  task("ayer", { venceEl: "2026-09-14" }),
  task("hoy", { hacerEl: day }),
  task("sin fecha"),
  { ...task("hecha", { status: "completed" }), completedAt: new Date(now).toISOString() },
  { ...task("anterior", { status: "completed" }), completedAt: new Date("2026-09-14T13:00:00").toISOString() },
  task("alerta", { hacerEl: "2026-09-16", reminder: {
    anchor: "planned", daysOffset: -1, time: "11:45", timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  } }),
];
const event = { id: "cita", description: "Consulta", kind: "event", date: day, startTime: "15:00" };
const cards = pocketCards(tasks, [event, { ...event, date: "2026-09-16" }], [], now, false);
assert.deepEqual(cards.map(c => c.title), ["alerta", "ayer", "hoy", "Consulta", "hecha"]);
assert.equal(cards[0].alert, true);
assert.equal(cards[1].label, "Vencida");
assert.equal(cards[3].label, "Hoy · 15:00");
assert.ok(cards[3].href.endsWith("evento=cita"));
assert.equal(cards[4].done, true);
assert.equal(pocketCards(tasks, [], [], now, true).length, tasks.length);
assert.deepEqual(pocketCards([], [], [], now, false), []);
const active = updateTaskStatus(tasks[4], "pending");
assert.equal(active.completedAt, null);
assert.equal(pocketCards([active], [], [], now, true)[0].done, false);
assert.deepEqual(practiceCards({ started: false }, undefined), []);
const practice = practiceCards({ started: true, today: 1800, goal: 1800 }, { started: true, seconds: 120, due: 4 });
assert.equal(practice[0].done, true);
assert.equal(practice[1].href, "/ingles?vista=repaso");
assert.deepEqual(pocketCards([], [], practice, now, false).map(c => c.key), ["english", "bass"]);
console.log("Epi Pocket verificado con tareas, agenda, recordatorios y prácticas.");
