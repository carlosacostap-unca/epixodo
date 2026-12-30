import assert from "node:assert/strict";
import { test } from "node:test";
import { defaultView, selectTasks } from "../app/lib/task-view.ts";
import { TaskSync } from "../mcp-apps/tasks/sync.ts";

const data = {
  subjects: [{ id: "s", name: "Historia" }, { id: "t", name: "Inglés" }],
  tasks: [
    { id: "a", title: "Leer", status: "pending", hacerEl: "2026-12-28", priority: "low", subjectIds: ["s", "t"] },
    { id: "b", title: "Ensayar", status: "waiting", venceEl: "2027-01-03", priority: "normal", subjectIds: [] },
    { id: "c", title: "Repasar", status: "in_progress", hacerEl: "2027-01-04", priority: "high", subjectIds: [] },
    { id: "d", title: "Anotar", status: "completed", hacerEl: "2026-12-27", priority: "high", subjectIds: [] },
    { id: "e", title: "Ver", status: "pending", priority: "normal", subjectIds: [] },
  ],
};
const query = (input, day = "2027-01-03") => selectTasks(data, { ...defaultView, ...input }, day).map(({ row }) => row);
const ids = (input, day) => query(input, day).map(row => row.id);

test("semanas de lunes a domingo al cambiar de año, sin depender de la hora local", () => {
  assert.deepEqual(ids({ period: "this_week" }), ["a", "b"]);
  assert.deepEqual(ids({ period: "this_week" }, "2026-12-28"), ["a", "b"]);
  assert.deepEqual(ids({ period: "next_week" }), ["c"]);
  assert.deepEqual(ids({ period: "this_month" }), ["b","c"]);
  assert.deepEqual(ids({ period: "today" }), ["b"]);
  assert.deepEqual(ids({ period: "tomorrow" }), ["c"]);
  assert.deepEqual(ids({ period: "overdue" }), ["a"]);
  assert.deepEqual(ids({ period: "undated" }), ["e"]);
});
test("filtros combinados y orden sin cambiar el espacio original", () => {
  assert.deepEqual(ids({ status: "pending", sortBy: "priority" }), ["c","b","e","a"]);
  assert.deepEqual(ids({ status: "unstarted" }), ["a","e"]);
  assert.deepEqual(ids({ status: "pending", period: "this_month", priority: "high" }), ["c"]);
  assert.deepEqual(ids({ status: "completed" }), ["d"]);
  assert.deepEqual(ids({ sortBy: "title" }), ["d","b","a","c","e"]);
  assert.deepEqual(ids({ sortBy: "date" }), ["d","a","b","c","e"]);
  assert.deepEqual(ids({}), ["a","b","c","d","e"]);
});
test("solo se comparten materias asociadas al pedir agrupación", () => {
  const rows = query({ groupBy: "subject" });
  assert.deepEqual(rows[0].subjects, ["Historia", "Inglés"]);
  assert.deepEqual(rows[1].subjects, []);
  assert.ok(query({}).every(row => !("subjects" in row) && !("subjectIds" in row)));
});
test("la sincronización conserva el orden elegido al mezclar estados", () => {
  const sync = new TaskSync({});
  sync.receive({ content: [{ type: "text", text: JSON.stringify(query({ sortBy: "date" })) }],
    _meta: { "epixodo/taskView": { settings: { sortBy: "date" } } } });
  assert.equal(sync.rows[0].id,"d");
});
