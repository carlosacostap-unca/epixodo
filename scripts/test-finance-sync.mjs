import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { mock } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { ensureOpeningBalance } from "./finance-opening-balance.mjs";
import { normalizedSchema } from "./normalized-schema-manifest.mjs";
import { pocketBaseRequest as pb } from "../app/lib/pocketbase-server.ts";
import { reconcileWorkspace } from "../app/lib/workspace-reconciliation.ts";
import { getAccountBalanceMinor } from "../app/lib/finance.ts";

// Never use a configured database, even when run with an existing .env.
assert.ok(process.argv[2], "npm run test:finance-sync -- <path to pocketbase executable>");
const binary = resolve(process.argv[2]);
const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const address = "127.0.0.1:" + probe.address().port;
probe.close();
await once(probe, "close");
process.env.POCKETBASE_URL = "http://" + address;
process.env.POCKETBASE_ADMIN_EMAIL = "sync@example.test";
process.env.POCKETBASE_ADMIN_PASSWORD = randomUUID();
delete process.env.POCKETBASE_ADMIN_TOKEN;
delete process.env.PB_AUTH_TOKEN;
process.env.POCKETBASE_NORMALIZED_READS = process.env.POCKETBASE_NORMALIZED_WRITES = "true";

const dir = mkdtempSync(join(tmpdir(), "epixodo-finance-"));
const flags = ["--dir", dir, "--hooksDir", join(dir, "hooks"), "--migrationsDir", join(dir, "migrations"), "--automigrate=false"];
let server;
try {
  execFileSync(binary, ["superuser", "create", process.env.POCKETBASE_ADMIN_EMAIL,
    process.env.POCKETBASE_ADMIN_PASSWORD, ...flags], { windowsHide: true });
  server = spawn(binary, ["serve", "--http", address, ...flags], { windowsHide: true, stdio: ["ignore", "ignore", "inherit"] });
  for (let i = 0; i < 100 && server.exitCode === null; i++) {
    if (await fetch(process.env.POCKETBASE_URL + "/api/health").then(r => r.ok, () => false)) break;
    await wait(50);
  }
  assert.equal(server.exitCode, null);
  await setup();
  await testSync();
} finally {
  if (server && server.exitCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
  rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
}

async function setup() {
  // Only the three exercised collections need fields beyond the owner filter.
  const text = name => ({ name, type: "text" });
  const stamps = [text("client_id"), text("client_created_at"), text("client_updated_at")];
  let accounts;
  for (const name of Object.keys(normalizedSchema)) {
    if (name.startsWith("companion_") || name === "workspace_migrations") continue;
    const fields = [text("owner")];
    if (name === "tasks") fields.push(...stamps, ...["title", "notes", "priority", "status"].map(text));
    if (name === "finance_accounts") fields.push(...stamps, ...["name", "account_type", "currency"].map(text),
      { name: "opening_balance_minor", type: "number", onlyInt: true, required: true });
    if (name === "finance_entries") fields.push(...stamps,
      ...["entry_kind", "entry_date", "description", "category"].map(text),
      { name: "account", type: "relation", collectionId: accounts.id, maxSelect: 1, required: true },
      { name: "amount_minor", type: "number", onlyInt: true, min: 1, required: true },
      { name: "expense_details", type: "json" });
    const indexes = fields.length === 1 ? [] : [`CREATE UNIQUE INDEX idx_${name} ON ${name} (owner, client_id)`];
    const created = await pb("/api/collections", { method: "POST", body: { name, type: "base", fields, indexes } });
    if (name === "finance_accounts") accounts = created;
  }
}

async function testSync() {
  const owner = "synthetic";
  mock.module("../app/lib/auth.ts", { namedExports: {
    getAuthenticatedUser: async () => ({ id: owner, policy: { areas: ["workspace"] } }),
  } });
  const { GET, PUT } = await import("../app/api/workspace/route.ts");
  const url = "http://localhost/api/workspace";
  const read = async () => {
    const response = await GET(new Request(url));
    assert.equal(response.status, 200);
    return { data: await response.json(), tag: response.headers.get("etag") };
  };
  const save = (data, tag) => PUT(new Request(url, {
    method: "PUT", body: JSON.stringify(data), headers: { "If-Match": tag, "X-Workspace-Owner": owner },
  }));
  const base = await read();
  const stamp = { createdAt: "2026-12-14T09:34:00.000Z", updatedAt: "2026-12-14T09:34:00.000Z" };
  const pending = {
    ...base.data,
    tasks: [{ ...stamp, id: "task", title: "Test", notes: "", subjectIds: [], status: "pending", priority: "normal" }],
    financeAccounts: [
      { ...stamp, id: "wallet", name: "Mercado Pago", type: "digital_wallet", currency: "ARS", openingBalanceMinor: 100 },
      { ...stamp, id: "card", name: "Visa", type: "credit", currency: "ARS", openingBalanceMinor: 0 },
    ],
    financeEntries: [100000, 100000, 93000, 100000, 100000, 100000].map((amount, i) => ({
      ...stamp, id: "buy-" + i, accountId: i === 2 ? "wallet" : "card",
      kind: "expense", date: "2026-12-13", description: "Compra", category: "", amountMinor: amount * 100,
      expense: { platform: "", channel: "Mercado Pago", method: i === 2 ? "Saldo" : "Visa", recipient: "", feeMinor: 0 },
    })),
  };
  const log = mock.method(console, "error", () => {});
  try {
    const failed = await save(pending, base.tag);
    assert.equal(failed.status, 422);
    assert.match((await failed.json()).error, /saldo inicial/);
    const [, diagnostic] = log.mock.calls[0].arguments;
    assert.equal(diagnostic.collection, "finance_accounts");
    assert.equal(diagnostic.method, "POST");
    assert.equal(diagnostic.fields.opening_balance_minor, "validation_required");
  } finally {
    log.mock.restore();
  }
  const partial = await read();
  assert.equal(partial.data.tasks.length, 1);
  assert.deepEqual(partial.data.financeAccounts.map(a => a.id), ["wallet"]);
  assert.equal(partial.data.financeEntries.length, 0);
  assert.equal((await save(pending, base.tag)).status, 412);
  const before = await pb("/api/collections/finance_accounts");
  await assert.rejects(ensureOpeningBalance(pb), /--apply/);
  await ensureOpeningBalance(pb, true);
  await ensureOpeningBalance(pb, true);
  await ensureOpeningBalance(pb);
  const after = await pb("/api/collections/finance_accounts");
  assert.deepEqual(after.fields, before.fields.map(field =>
    field.name === "opening_balance_minor" ? { ...field, required: false } : field));
  assert.deepEqual(after.indexes, before.indexes);
  assert.equal(normalizedSchema.finance_accounts.fields.opening_balance_minor.required, false);
  assert.deepEqual((await read()).data, partial.data);

  // Simulate a lost response after two successful inserts. Retry the original checkpoint.
  const originalFetch = globalThis.fetch;
  const intercept = mock.method(globalThis, "fetch", async (target, init) => {
    const response = await originalFetch(target, init);
    if (target.pathname === "/api/collections/finance_entries/records" && init.method === "POST" &&
        JSON.parse(init.body).client_id === "buy-1" && response.ok) throw new Error("Connection lost");
    return response;
  });
  const retry = remote => save(reconcileWorkspace(base.data, pending, remote.data), remote.tag);
  try {
    assert.equal((await retry(partial)).status, 500);
  } finally {
    intercept.mock.restore();
  }
  const interrupted = await read();
  assert.equal(interrupted.data.financeEntries.length, 2);
  const records = async () => (await pb("/api/collections/finance_entries/records")).items;
  const first = await records();
  // Another session created a task after the interruption.
  await pb("/api/collections/tasks/records", { method: "POST", body: {
    owner, client_id: "external", title: "Otra tarea", status: "pending", priority: "normal",
    client_created_at: stamp.createdAt, client_updated_at: stamp.updatedAt,
  } });
  assert.equal((await retry(interrupted)).status, 412);
  assert.equal((await retry(await read())).status, 200);
  assert.equal((await retry(await read())).status, 200);
  const saved = (await read()).data;
  const byId = (a, b) => a.id.localeCompare(b.id);
  assert.deepEqual(saved.financeEntries.sort(byId), pending.financeEntries);
  assert.deepEqual(saved.financeAccounts.sort(byId), pending.financeAccounts.sort(byId));
  assert.deepEqual(saved.tasks.map(t => t.id).sort(), ["external", "task"]);
  const rows = await records();
  assert.equal(rows.length, 6);
  for (const row of first) assert.equal(rows.find(r => r.client_id === row.client_id).id, row.id);
  assert.equal(saved.financeEntries.reduce((sum, e) => sum + e.amountMinor, 0), 59300000);
  assert.equal(getAccountBalanceMinor(saved.financeAccounts[0], saved.financeEntries), -50000000);
  assert.equal(getAccountBalanceMinor(saved.financeAccounts[1], saved.financeEntries), 100 - 9300000);
  const current = await read();
  current.data.financeAccounts.find(a => a.id === "wallet").openingBalanceMinor = -100;
  assert.equal((await save(current.data, current.tag)).status, 200);
  assert.equal((await read()).data.financeAccounts.find(a => a.id === "wallet").openingBalanceMinor, -100);
  console.log("Finance sync passed: zero balance, partial writes, stable IDs, separate card and wallet.");
}
