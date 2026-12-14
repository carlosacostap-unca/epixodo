import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const nodeRequire = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const moduleCache = new Map();

function loadTypeScriptModule(filename) {
  const resolved = path.resolve(filename);
  if (moduleCache.has(resolved)) return moduleCache.get(resolved).exports;

  const source = fs.readFileSync(resolved, "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: resolved,
  }).outputText;
  const loaded = { exports: {} };
  moduleCache.set(resolved, loaded);

  function localRequire(specifier) {
    if (!specifier.startsWith(".")) return nodeRequire(specifier);
    const base = path.resolve(path.dirname(resolved), specifier);
    return loadTypeScriptModule(path.extname(base) ? base : `${base}.ts`);
  }

  const execute = new Function("require", "module", "exports", "__filename", "__dirname", output);
  execute(localRequire, loaded, loaded.exports, resolved, path.dirname(resolved));
  return loaded.exports;
}

const finance = loadTypeScriptModule(path.join(__dirname, "..", "app", "lib", "finance.ts"));
const history = loadTypeScriptModule(path.join(__dirname, "..", "app", "modules", "finance", "history.ts"));
const { movementAmounts, expenseFields } = loadTypeScriptModule(path.join(__dirname, "..", "app", "modules", "finance", "expense-form.ts"));
const codec = loadTypeScriptModule(path.join(__dirname, "..", "app", "lib", "workspace-codec.ts"));
const storage = loadTypeScriptModule(path.join(__dirname, "..", "app", "lib", "task-storage.ts"));

const timestamp = "2026-07-23T12:00:00.000Z";
const account = {
  id: "account-ars",
  name: "Cuenta sueldo",
  type: "bank",
  currency: "ARS",
  openingBalanceMinor: -1000,
  createdAt: timestamp,
  updatedAt: timestamp,
};
const usdAccount = {
  ...account,
  id: "account-usd",
  name: "Ahorros",
  currency: "USD",
  openingBalanceMinor: 10000,
};

function entry(id, accountId, kind, date, amountMinor, description = id) {
  return {
    id,
    accountId,
    kind,
    date,
    description,
    amountMinor,
    category: "Prueba",
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function duePayment(
  id,
  accountId,
  dueDate,
  status = "pending",
  paidAt = null,
  amountMinor = 2500,
  currency = "ARS",
) {
  return {
    id,
    accountId,
    description: id,
    amountMinor,
    currency,
    dueDate,
    category: "Servicios",
    status,
    paidAt,
    createdAt: timestamp,
    updatedAt: paidAt ?? timestamp,
  };
}

assert.equal(finance.parseMinorAmount("1.234,56"), 123456);
assert.equal(finance.parseMinorAmount(" 12.500 "), 1250000);
assert.equal(finance.parseMinorAmount("-1.234.567,8"), -123456780);
for (const malformed of ["0.001", "1.234,567", "12.34,56", "1,234.56", "1.234.56", "1..234", "90071992547409,92"]) {
  assert.equal(finance.parseMinorAmount(malformed), null, malformed);
}
assert.equal(finance.parseMinorAmount("123,45"), 12345);
assert.equal(finance.parseMinorAmount("-10.50"), -1050);
assert.equal(finance.parseMinorAmount("0,001"), null);
assert.equal(finance.minorAmountToInput(-1050), "-10,50");
assert.match(finance.formatMoney(12345, "ARS"), /123[.,]45/);

const createdAccount = finance.createFinanceAccount(
  { name: "  Billetera  ", type: "digital_wallet", currency: "ars", openingBalanceMinor: 0 },
  new Date(timestamp),
);
assert.equal(createdAccount.name, "Billetera");
assert.equal(createdAccount.currency, "ARS");
assert.equal(
  finance.createFinanceAccount(
    { name: "", type: "bank", currency: "ARS", openingBalanceMinor: 0 },
    new Date(timestamp),
  ),
  null,
);

const julyIncome = entry("income-july", account.id, "income", "2026-07-10", 5000);
const julyExpense = entry("expense-july", account.id, "expense", "2026-07-20", 2000);
const augustExpense = entry("expense-august", account.id, "expense", "2026-08-01", 500);
const usdIncome = entry("income-usd", usdAccount.id, "income", "2026-07-22", 2500);
const entries = [julyIncome, julyExpense, augustExpense, usdIncome];

const card = { ...account, id: "card", name: "Visa personal", type: "credit", openingBalanceMinor: 0 };
const transfer = {
  ...expenseFields(), channel: "Mercado Pago", method: "Visa personal", recipient: "Ana", fee: "3,5", feeUnit: "percent",
};
const amounts = movementAmounts("expense", "10.000", transfer);
assert.equal(amounts.amountMinor, 1035000);
assert.equal(amounts.expense.feeMinor, 35000);
assert.equal(amounts.expense.feeBasisPoints, 350);
assert.deepEqual(movementAmounts("expense", "10000", expenseFields(amounts.expense)), amounts);
assert.equal(movementAmounts("expense", "0,05", { ...transfer, fee: "10" }).amountMinor, 6);
assert.equal(movementAmounts("expense", "100", { ...transfer, feeUnit: "fixed", fee: "22,35" }).amountMinor, 12235);
for (const fee of ["-1", "1,456", "1.234", "abc"]) {
  assert.equal(movementAmounts("expense", "100", { ...transfer, fee }), null);
}
assert.equal(movementAmounts("expense", "90071992547409,91", transfer), null);
const debit = { ...julyExpense, id: "transfer", accountId: card.id, ...amounts };
assert.equal(finance.getAccountBalanceMinor(card, [debit]), -1035000);
assert.equal(finance.getAccountBalanceMinor(account, [debit]), account.openingBalanceMinor);
assert.equal(finance.projectedBalanceMinor(-1035000, debit, debit), -1035000);
assert.equal(finance.patchFinanceEntry(debit, { amountMinor: 1 }, new Set([card.id])), null);
assert.equal(finance.patchFinanceEntry(debit, { kind: "income" }, new Set([card.id])).expense, undefined);
assert.deepEqual(movementAmounts("income", "100", transfer), { amountMinor: 10000, expense: undefined });
const findTransfer = history.entryHistory([debit], new Map([[card.id, card]]), history.allEntries, "mercado visa ana recargo");
assert.deepEqual(findTransfer.totals.get("ARS"), { income: 0, expense: 1035000, fees: 35000 });
const stored = codec.normalizeWorkspaceData({ tasks: [], financeAccounts: [card], financeEntries: [debit] });
assert.deepEqual(codec.parseWorkspaceJson(JSON.stringify(stored)).financeEntries, [debit]);
const malformed = { ...debit, expense: { ...debit.expense, feeMinor: -10 } };
const restored = codec.normalizeWorkspaceData({ tasks: [], financeAccounts: [card], financeEntries: [malformed] });
assert.equal(restored.financeEntries[0].amountMinor, debit.amountMinor);
assert.equal(restored.financeEntries[0].expense, undefined);

assert.equal(finance.getAccountBalanceMinor(account, entries), 1500);
assert.equal(finance.projectedBalanceMinor(1500, julyExpense), -500);
assert.equal(finance.projectedBalanceMinor(1500, julyExpense, julyExpense), 1500);
assert.equal(finance.projectedBalanceMinor(1500, { ...julyExpense, kind: "income" }, julyExpense), 5500);
assert.equal(finance.projectedBalanceMinor(12500, { ...julyExpense, accountId: usdAccount.id }, julyExpense), 10500);

const accountsById = new Map([account, usdAccount].map((item) => [item.id, item]));
const july = { ...history.allEntries, month: "2026-07" };
const filtered = history.entryHistory(entries, accountsById, july, "");
assert.deepEqual(filtered.totals.get("ARS"), { income: 5000, expense: 2000, fees: 0 });
assert.deepEqual(filtered.totals.get("USD"), { income: 2500, expense: 0, fees: 0 });
assert.deepEqual(history.entryHistory(entries, accountsById, {
  ...july, kind: "income", accountId: account.id, category: "Prueba",
}, "sueldo 50,00").matches, [julyIncome]);
assert.deepEqual(history.entryHistory(entries, accountsById, { ...july, category: "" }, "").matches, []);
const coffee = { ...julyExpense, description: "Café", amountMinor: 123456, category: "" };
for (const query of ["cafe gasto", "1.234,56", "20/07/2026"]) {
  assert.deepEqual(history.entryHistory([coffee], accountsById, { ...july, category: "" }, query).matches, [coffee]);
}
assert.deepEqual(
  finance.sortedFinanceEntries(entries).map((item) => item.id),
  ["expense-august", "income-usd", "expense-july", "income-july"],
);

const summaries = finance.getFinanceCurrencySummaries(
  [account, usdAccount],
  entries,
  "2026-07",
);
assert.deepEqual(summaries, [
  { currency: "ARS", balanceMinor: 1500, incomeMinor: 5000, expenseMinor: 2000 },
  { currency: "USD", balanceMinor: 12500, incomeMinor: 2500, expenseMinor: 0 },
]);

assert.equal(
  finance.patchFinanceAccount(account, { currency: "USD" }, true, new Date(timestamp)),
  null,
);
assert.equal(
  finance.patchFinanceAccount(account, { name: "  Banco diario  " }, true, new Date(timestamp)).name,
  "Banco diario",
);
assert.equal(
  finance.patchFinanceEntry(julyIncome, { amountMinor: 0 }, new Set([account.id]), new Date(timestamp)),
  null,
);

const createdEntry = finance.createFinanceEntry(
  {
    accountId: account.id,
    kind: "expense",
    date: "2026-07-23",
    description: "  Supermercado  ",
    amountMinor: 1234,
    category: "  Comida  ",
  },
  new Set([account.id]),
  new Date(timestamp),
);
assert.equal(createdEntry.description, "Supermercado");
assert.equal(createdEntry.category, "Comida");
assert.equal(
  finance.createFinanceEntry(
    { accountId: "missing", kind: "income", date: "2026-07-23", description: "Pago", amountMinor: 10 },
    new Set([account.id]),
    new Date(timestamp),
  ),
  null,
);

const createdPayment = finance.createFinanceDuePayment(
  {
    accountId: account.id,
    description: "  Electricidad  ",
    amountMinor: 4321,
    currency: "ARS",
    dueDate: "2026-07-27",
    category: "  Servicios  ",
  },
  new Map([[account.id, account.currency]]),
  new Date(timestamp),
);
assert.equal(createdPayment.description, "Electricidad");
assert.equal(createdPayment.category, "Servicios");
assert.equal(createdPayment.status, "pending");
assert.equal(createdPayment.paidAt, null);
assert.equal(createdPayment.currency, "ARS");
const unlinkedPayment = finance.createFinanceDuePayment(
  {
    accountId: null,
    description: "  Obra social  ",
    amountMinor: 9000,
    currency: "usd",
    dueDate: "2026-07-28",
  },
  new Map([[account.id, account.currency]]),
  new Date(timestamp),
);
assert.equal(unlinkedPayment.accountId, null);
assert.equal(unlinkedPayment.currency, "USD");
assert.equal(
  finance.createFinanceDuePayment(
    { accountId: account.id, description: "Inválido", amountMinor: 0, currency: "ARS", dueDate: "2026-07-27" },
    new Map([[account.id, account.currency]]),
    new Date(timestamp),
  ),
  null,
);
assert.equal(
  finance.patchFinanceDuePayment(createdPayment, { dueDate: "fecha" }, new Map([[account.id, account.currency]])),
  null,
);
assert.equal(
  finance.patchFinanceDuePayment(createdPayment, { currency: "USD" }, new Map([[account.id, account.currency]])),
  null,
);

const paidPayment = finance.setFinanceDuePaymentStatus(
  createdPayment,
  "paid",
  new Date("2026-07-24T09:30:00.000Z"),
);
assert.equal(paidPayment.paidAt, "2026-07-24T09:30:00.000Z");
assert.equal(finance.setFinanceDuePaymentStatus(paidPayment, "pending", new Date(timestamp)).paidAt, null);
assert.equal(finance.getFinanceDuePaymentUrgency(duePayment("late", account.id, "2026-07-22"), "2026-07-23"), "overdue");
assert.equal(finance.getFinanceDuePaymentUrgency(duePayment("today", account.id, "2026-07-23"), "2026-07-23"), "today");
assert.equal(finance.getFinanceDuePaymentUrgency(duePayment("next", account.id, "2026-07-24"), "2026-07-23"), "upcoming");
assert.equal(finance.getFinanceDuePaymentUrgency(paidPayment, "2026-07-23"), "paid");

const pendingLate = duePayment("pending-late", account.id, "2026-07-20");
const pendingNext = duePayment("pending-next", account.id, "2026-07-28");
const paidOlder = duePayment("paid-older", account.id, "2026-07-18", "paid", "2026-07-21T10:00:00.000Z");
const paidRecent = duePayment("paid-recent", account.id, "2026-07-19", "paid", "2026-07-22T10:00:00.000Z");
assert.deepEqual(
  finance.sortedFinanceDuePayments([paidOlder, pendingNext, paidRecent, pendingLate]).map((item) => item.id),
  ["pending-late", "pending-next", "paid-recent", "paid-older"],
);

const removed = finance.removeFinanceAccount(
  [account, usdAccount],
  entries,
  account.id,
  [pendingLate, duePayment("keep", usdAccount.id, "2026-07-30")],
);
assert.deepEqual(removed.accounts.map((item) => item.id), [usdAccount.id]);
assert.deepEqual(removed.entries.map((item) => item.id), [usdIncome.id]);
assert.deepEqual(removed.duePayments.map((item) => item.id), ["pending-late", "keep"]);
assert.equal(removed.duePayments[0].accountId, null);

const task = {
  id: "task-a",
  title: "Conservar",
  notes: "",
  status: "pending",
  subjectIds: [],
  phaseId: null,
  parentTaskId: null,
  hacerEl: null,
  venceEl: null,
  priority: "normal",
  createdAt: timestamp,
  updatedAt: timestamp,
  completedAt: null,
};
const legacy = codec.normalizeWorkspaceData({ tasks: [task], subjects: [], phases: [] });
assert.equal(legacy.tasks[0].title, "Conservar");
assert.deepEqual(legacy.financeAccounts, []);
assert.deepEqual(legacy.financeEntries, []);
assert.deepEqual(legacy.financeDuePayments, []);

const normalized = codec.normalizeWorkspaceData({
  tasks: [task],
  subjects: [],
  phases: [],
  financeAccounts: [account, { ...account, id: "bad", currency: "pesos" }],
  financeEntries: [
    julyIncome,
    entry("orphan", "missing", "income", "2026-07-22", 100),
    entry("zero", account.id, "expense", "2026-07-22", 0),
  ],
  financeDuePayments: [
    pendingLate,
    { ...duePayment("legacy-payment", account.id, "2026-07-25"), currency: undefined },
    duePayment("unlinked-payment", null, "2026-07-26", "pending", null, 3000, "USD"),
    duePayment("orphan-payment", "missing", "2026-07-24"),
    duePayment("invalid-payment", account.id, "not-a-date"),
    duePayment("broken-paid", account.id, "2026-07-24", "paid", null),
  ],
});
assert.deepEqual(normalized.financeAccounts.map((item) => item.id), [account.id]);
assert.deepEqual(normalized.financeEntries.map((item) => item.id), [julyIncome.id]);
assert.deepEqual(
  normalized.financeDuePayments.map((item) => item.id),
  [pendingLate.id, "legacy-payment", "unlinked-payment"],
);
assert.equal(normalized.financeDuePayments[1].currency, "ARS");
assert.equal(normalized.financeDuePayments[2].accountId, null);
assert.equal(normalized.tasks.length, 1);
assert.equal(codec.hasWorkspaceContent(normalized), true);

const roundTrip = codec.parseWorkspaceJson(JSON.stringify(normalized));
assert.deepEqual(roundTrip.financeAccounts, normalized.financeAccounts);
assert.deepEqual(roundTrip.financeEntries, normalized.financeEntries);
assert.deepEqual(roundTrip.financeDuePayments, normalized.financeDuePayments);

const memory = new Map();
global.window = {
  localStorage: {
    getItem(key) { return memory.get(key) ?? null; },
    setItem(key, value) { memory.set(key, value); },
  },
};
storage.saveWorkspace(normalized);
assert.deepEqual(storage.loadWorkspace().financeEntries, normalized.financeEntries);
assert.deepEqual(storage.loadWorkspace().financeDuePayments, normalized.financeDuePayments);
assert.equal(storage.saveWorkspaceCheckpoint("owner", { confirmed: normalized, pending: stored }), true);
assert.deepEqual(storage.loadWorkspaceCheckpoint("owner").pending.financeEntries, [debit]);
assert.equal(storage.loadWorkspaceCheckpoint("other"), null);
global.window.localStorage.setItem = () => { throw new Error("Quota exceeded"); };
assert.equal(storage.saveWorkspaceCheckpoint("owner", { confirmed: stored, pending: null }), false);
assert.deepEqual(storage.loadWorkspaceCheckpoint("owner").pending.financeEntries, [debit]);
delete global.window;

const financeViewSource = fs.readFileSync(
  path.join(__dirname, "..", "app", "modules", "finance", "view.tsx"),
  "utf8",
);
assert.match(financeViewSource, /role="alert"/);
assert.match(financeViewSource, /window\.confirm/);
assert.match(financeViewSource, /disabled=\{currencyLocked\}/);
assert.match(financeViewSource, /finance\.updateEntry/);
assert.match(financeViewSource, /Fecha de vencimiento/);
assert.match(financeViewSource, /Sin cuenta definida/);
assert.match(financeViewSource, /payment\.currency/);
assert.match(financeViewSource, /finance\.setDuePaymentStatus/);
assert.match(financeViewSource, /finance\.deleteDuePayment/);

console.log("Finance domain, persistence, and interaction workflow tests passed.");
