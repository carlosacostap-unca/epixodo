// FinanceEntry.amountMinor is the entire debit, including the fee.
export type ExpenseDetails = {
  platform: string;
  channel: string;
  method: string;
  recipient: string;
  feeMinor: number;
  feeBasisPoints?: number;
};

export function expenseAmounts(base: number, fee: number, percentage: boolean) {
  if (!Number.isSafeInteger(base) || base <= 0 || !Number.isSafeInteger(fee) || fee < 0) return null;
  // Round a percentage to the nearest cent once, including at the half-cent boundary.
  const feeMinor = percentage
    ? Number((BigInt(base) * BigInt(fee) + BigInt(5000)) / BigInt(10000))
    : fee;
  const amountMinor = base + feeMinor;
  if (!Number.isSafeInteger(amountMinor)) return null;
  return { amountMinor, feeMinor, ...(percentage && fee ? { feeBasisPoints: fee } : {}) };
}

export function validExpenseDetails(value: unknown, total: number): value is ExpenseDetails {
  if (!value || typeof value !== "object") return false;
  const details = value as ExpenseDetails;
  const { platform, channel, method, recipient, feeMinor, feeBasisPoints } = details;
  if (![platform, channel, method, recipient].every((field) => typeof field === "string" && field.length <= 120)) return false;
  if (!Number.isSafeInteger(feeMinor) || feeMinor < 0 || feeMinor >= total) return false;
  return feeBasisPoints === undefined ||
    expenseAmounts(total - feeMinor, feeBasisPoints, true)?.feeMinor === feeMinor;
}

export function expenseProperty(kind: unknown, total: number, value: unknown): { expense?: ExpenseDetails } {
  if (kind !== "expense" || !validExpenseDetails(value, total)) return {};
  const { platform, channel, method, recipient, feeMinor, feeBasisPoints } = value;
  const labels = {
    platform: platform.trim(), channel: channel.trim(), method: method.trim(), recipient: recipient.trim(),
  };
  if (!feeMinor && !feeBasisPoints && !Object.values(labels).some(Boolean)) return {};
  return { expense: { ...labels, feeMinor, ...(feeBasisPoints ? { feeBasisPoints } : {}) } };
}
