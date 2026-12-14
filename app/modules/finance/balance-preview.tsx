import { formatMoney, projectedBalanceMinor, type FinanceAccount, type FinanceEntry, type FinanceEntryKind } from "../../lib/finance";

export default function BalancePreview({ account, balance, kind, amountMinor, original }: {
  account: FinanceAccount;
  balance: number;
  kind: FinanceEntryKind;
  amountMinor: number | null;
  original?: FinanceEntry | null;
}) {
  const projected = amountMinor !== null && amountMinor > 0
    ? projectedBalanceMinor(balance, { accountId: account.id, amountMinor, kind }, original)
    : null;
  return (
    <div aria-live="polite" className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-xs text-(--workspace-muted)">
      <div className="min-w-0">
        Saldo actual
        <p className="mt-1 wrap-anywhere font-mono text-sm">{formatMoney(balance, account.currency)}</p>
      </div>
      <div aria-hidden="true">→</div>
      <div className="min-w-0 text-right">
        Al guardar
        <p className="mt-1 wrap-anywhere font-mono text-sm font-semibold text-(--workspace-ink)">
          {projected === null ? "—" : formatMoney(projected, account.currency)}
        </p>
      </div>
    </div>
  );
}
