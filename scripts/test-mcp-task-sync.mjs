import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as tick } from "node:timers/promises";
import { TaskSync } from "../mcp-apps/tasks/sync.ts";

const text = value => ({ type: "text", text: JSON.stringify(value) });
const list = (status = "in_progress", versions = { a: "a1", b: "b1" }) => ({
  content: [text([{ id: "a", title: "A", status }, { id: "b", title: "B", status: "pending" }])],
  _meta: { "epixodo/taskVersions": versions },
});
const receipt = (id, status, updatedAt) => ({
  content: [text({ id, updated: true })], _meta: { "epixodo/taskUpdate": { id, status, updatedAt } },
});

function setup(read = async () => list()) {
  const writes = [];
  const renders = [];
  let reads = 0;
  const sync = new TaskSync({
    save: write => new Promise((resolve, reject) => writes.push({ ...write, resolve, reject })),
    list: () => { reads++; return read(); },
    render: message => renders.push({ message, statuses: sync.rows.map(row => sync.status(row)) }),
  });
  sync.receive(list());
  return { sync, writes, last: () => renders.at(-1), reads: () => reads };
}

test("las casillas cambian antes de la respuesta y una reversión usa la nueva versión", async () => {
  const { sync, writes, reads, last } = setup();
  sync.toggle("a", true);
  assert.deepEqual(last().statuses, ["completed", "pending"]);
  sync.toggle("b", true);
  sync.toggle("a", false);
  assert.deepEqual(last().statuses, ["pending", "completed"]);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].expectedUpdatedAt, "a1");
  writes[0].resolve(receipt("a", "completed", "a2"));
  await tick();
  assert.deepEqual(last().statuses, ["pending", "completed"]);
  assert.equal(writes[1].expectedUpdatedAt, "a2");
  assert.equal(writes[1].status, "pending");
  writes[1].resolve(receipt("a", "pending", "a3"));
  await tick();
  assert.equal(writes[2].expectedUpdatedAt, "b1");
  writes[2].resolve(receipt("b", "completed", "b2"));
  await tick();
  assert.equal(reads(), 0);
  assert.equal(sync.busy, false);
  assert.deepEqual(last().statuses, ["pending", "completed"]);
});

test("varios toques se agrupan y no escriben cambios innecesarios", async () => {
  const { sync, writes, last } = setup();
  sync.toggle("a", true);
  sync.toggle("a", false);
  sync.toggle("a", true);
  sync.toggle("b", true);
  sync.toggle("b", false);
  writes[0].resolve(receipt("a", "completed", "a2"));
  await tick();
  assert.equal(sync.busy, false);
  assert.equal(writes.length, 1);
  assert.deepEqual(last().statuses, ["completed", "pending"]);
});

test("un rechazo revierte solo la tarea afectada y conserva el aviso", async () => {
  const { sync, writes, last } = setup();
  sync.toggle("a", true);
  sync.toggle("b", true);
  writes[0].resolve({ isError: true, content: [text("error")] });
  await tick();
  assert.deepEqual(last().statuses, ["in_progress", "completed"]);
  assert.equal(writes[1].id, "b");
  writes[1].resolve(receipt("b", "completed", "b2"));
  await tick();
  assert.match(last().message, /No se pudo cambiar/);
});

test("una pérdida de respuesta no repite la escritura ni sobrescribe otra edición", async () => {
  const { sync, writes, last, reads } = setup(async () => list("completed", { a: "a2", b: "externa" }));
  sync.toggle("a", true);
  sync.toggle("b", true);
  writes[0].reject(new Error("timeout"));
  await tick();
  assert.equal(writes.length, 1);
  assert.equal(reads(), 1);
  assert.equal(sync.busy, false);
  assert.equal(sync.rows.find(row => row.id === "a").status, "completed");
  assert.match(last().message, /sin guardar/);
});

test("un servidor anterior permite deshacer al recuperar la versión", async () => {
  const { sync, writes, reads } = setup(async () => list("completed", { a: "a2", b: "b1" }));
  sync.toggle("a", true);
  sync.toggle("a", false);
  writes[0].resolve({ content: [text({ id: "a", updated: true })] });
  await tick();
  assert.equal(reads(), 1);
  assert.equal(writes[1].expectedUpdatedAt, "a2");
  writes[1].resolve(receipt("a", "pending", "a3"));
  await tick();
  assert.equal(sync.busy, false);
});

test("una advertencia vuelve a comprobar permisos y respeta el modo de lectura", async () => {
  const { sync, writes, reads } = setup(async () => list("completed", {}));
  sync.toggle("a", true);
  sync.toggle("b", true);
  writes[0].resolve({ content: [text({ id: "a" }), text({ saved: true, verified: false })] });
  await tick();
  assert.equal(reads(), 1);
  assert.equal(sync.editable, false);
  sync.toggle("a", false);
  assert.equal(writes.length, 1);
});

test("si falla también la consulta no quedan escrituras ni permisos obsoletos", async () => {
  const { sync, writes, last } = setup(async () => { throw new Error("offline"); });
  sync.toggle("a", true);
  sync.toggle("b", true);
  writes[0].resolve(receipt("otra", "completed", "a2"));
  await tick();
  assert.equal(sync.busy, false);
  assert.equal(sync.editable, false);
  assert.equal(writes.length, 1);
  assert.match(last().message, /No se pudo leer/);
});
