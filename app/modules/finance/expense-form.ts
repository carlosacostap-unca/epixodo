import { expenseAmounts, expenseProperty, type ExpenseDetails } from "../../lib/expense-details";
import { minorAmountToInput, parseMinorAmount, type FinanceEntryKind } from "../../lib/finance";

export function expenseFields(expense?: ExpenseDetails) {
  const fee = expense?.feeBasisPoints ?? expense?.feeMinor;
  return {
    platform: expense?.platform ?? "",
    channel: expense?.channel ?? "",
    method: expense?.method ?? "",
    recipient: expense?.recipient ?? "",
    fee: fee ? minorAmountToInput(fee) : "",
    feeUnit: expense?.feeBasisPoints ? "percent" : "fixed",
  };
}

export function movementAmounts(kind: FinanceEntryKind, amount: string, fields: Record<string, string>) {
  const base = parseMinorAmount(amount);
  if (base === null || base <= 0) return null;
  if (kind === "income") return { amountMinor: base, expense: undefined };
  const percent = fields.feeUnit === "percent";
  const fee = fields.fee?.trim() ? parseMinorAmount(fields.fee) : 0;
  if (fee === null || (percent && fields.fee?.trim() && !/^\d+(?:[.,]\d{1,2})?$/.test(fields.fee.trim()))) return null;
  const amounts = expenseAmounts(base, fee, percent);
  if (!amounts) return null;
  const { expense } = expenseProperty(kind, amounts.amountMinor, {
    ...amounts, platform: fields.platform ?? "", channel: fields.channel ?? "",
    method: fields.method ?? "", recipient: fields.recipient ?? "",
  });
  return { amountMinor: amounts.amountMinor, expense };
}
