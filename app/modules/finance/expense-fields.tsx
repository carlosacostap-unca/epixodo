import { useId, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { formatMoney } from "../../lib/finance";
import type { movementAmounts } from "./expense-form";

const options = [
  { key: "platform", label: "Comercio o plataforma", placeholder: "PedidosYa, Uber…", choices: ["PedidosYa", "Uber"] },
  { key: "channel", label: "Canal de pago", placeholder: "Mercado Pago, Pago Móvil…", choices: ["Mercado Pago", "Pago Móvil", "Directo"] },
  { key: "method", label: "Medio de pago", placeholder: "Efectivo, Visa personal…", choices: ["Efectivo", "Saldo de Mercado Pago", "Crédito de Mercado Pago", "Tarjeta de crédito", "Tarjeta de débito", "Transferencia bancaria"] },
  { key: "recipient", label: "Destinatario", placeholder: "A quién le transferiste", choices: [] },
] as const;

export default function ExpenseFields({ fields, set, currency, amounts }: {
  fields: Record<string, string>;
  set: (key: string, value: string) => void;
  currency?: string;
  amounts: ReturnType<typeof movementAmounts>;
}) {
  const prefix = useId();
  const [open, setOpen] = useState(() => Boolean(fields.fee || options.some(({ key }) => fields[key])));
  const control = `${ui.control} w-full px-3`;
  return (
    <div className="min-w-0 border-y border-(--workspace-border)">
      <button type="button" aria-expanded={open} aria-controls={prefix} onClick={() => setOpen(!open)}
        className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-left text-sm font-semibold text-(--accent)">
        Detalle del pago y recargo
        <span aria-hidden="true" className="text-lg">{open ? "−" : "+"}</span>
      </button>
      <div id={prefix} hidden={!open}>
        <p className="mb-3 text-xs text-(--workspace-muted)">Solo se debita la cuenta elegida. Si usás tarjeta, anotá un alias y omití el número.</p>
        <div className="grid gap-3 pb-3 sm:grid-cols-2">
          {options.map(({ key, label, placeholder, choices }) => (
            <label key={key} className={`${ui.label} min-w-0`}>
              {label}
              <input value={fields[key] ?? ""} onChange={(event) => set(key, event.target.value)}
                maxLength={120} placeholder={placeholder} list={choices.length ? prefix + key : undefined} className={control} />
              {choices.length ? <datalist id={prefix + key}>{choices.map((choice) => <option key={choice} value={choice} />)}</datalist> : null}
            </label>
          ))}
          <label className={`${ui.label} min-w-0`}>
            Recargo
            <input name="fee" value={fields.fee ?? ""} inputMode="decimal" placeholder="0,00"
              onChange={(event) => set("fee", event.target.value)} className={control} />
          </label>
          <label className={`${ui.label} min-w-0`}>
            Tipo de recargo
            <select value={fields.feeUnit ?? "fixed"} onChange={(event) => set("feeUnit", event.target.value)} className={control}>
              <option value="fixed">{currency ? `Monto (${currency})` : "Monto fijo"}</option>
              <option value="percent">Porcentaje (%)</option>
            </select>
          </label>
        </div>
      </div>
      {currency && amounts?.expense?.feeMinor ? (
        <p aria-live="polite" className="flex flex-wrap justify-between gap-2 pb-3 text-sm tabular-nums">
          <span>Recargo {formatMoney(amounts.expense.feeMinor, currency)}</span>
          <strong>Total {formatMoney(amounts.amountMinor, currency)}</strong>
        </p>
      ) : null}
    </div>
  );
}
