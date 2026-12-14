import { formatMoney, minorAmountToInput, parseMinorAmount, type FinanceAccount, type FinanceEntry } from "../../lib/finance";

export type HistoryFilters = {
  month: string;
  accountId: string;
  kind: FinanceEntry["kind"] | "";
  category: string | null;
};

export const allEntries: HistoryFilters = { month: "", accountId: "", kind: "", category: null };

function searchable(value: string) {
  return value.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function entryHistory(entries: FinanceEntry[], accounts: Map<string, FinanceAccount>, filters: HistoryFilters, query: string) {
  const terms = searchable(query.trim()).split(/\s+/).filter(Boolean);
  const amount = parseMinorAmount(query);
  const totals = new Map<string, { income: number; expense: number; fees: number }>();
  const matches = entries.filter((entry) => {
    if (filters.kind && entry.kind !== filters.kind) return false;
    if (filters.accountId && entry.accountId !== filters.accountId) return false;
    if (!entry.date.startsWith(filters.month)) return false;
    if (filters.category !== null && entry.category !== filters.category) return false;
    const account = accounts.get(entry.accountId);
    if (!account) return false;
    if (terms.length && amount !== entry.amountMinor) {
      const detail = entry.expense;
      const text = searchable([
        entry.description, entry.category, account.name, account.currency, entry.kind,
        detail?.platform, detail?.channel, detail?.method, detail?.recipient,
        detail?.feeMinor ? `recargo ${minorAmountToInput(detail.feeMinor)} ${minorAmountToInput(entry.amountMinor - detail.feeMinor)}` : "",
        entry.kind === "income" ? "ingresos" : "egresos gastos",
        entry.date, entry.date.split("-").reverse().join("/"),
        minorAmountToInput(entry.amountMinor), String(entry.amountMinor / 100),
        formatMoney(entry.amountMinor, account.currency),
      ].join(" "));
      if (!terms.every((term) => text.includes(term))) return false;
    }
    const total = totals.get(account.currency) ?? { income: 0, expense: 0, fees: 0 };
    total[entry.kind] += entry.amountMinor;
    total.fees += entry.expense?.feeMinor ?? 0;
    totals.set(account.currency, total);
    return true;
  });
  return { matches, totals };
}
