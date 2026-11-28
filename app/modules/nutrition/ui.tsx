import type { ReactNode } from "react";
import ui from "../../components/workspace-screen.module.css";
import { formatMilliValue, type NutrientTotals } from "../../lib/nutrition";

export const inputClass = `${ui.control} w-full px-3`;
export const primaryClass = `${ui.button} ${ui.primary}`;
export const dangerClass = `${ui.button} ${ui.danger}`;

export function NutrientLine({ nutrients }: { nutrients: NutrientTotals }) {
  return (
    <span className="flex flex-wrap gap-x-2 gap-y-1 font-mono text-xs text-(--workspace-muted) tabular-nums">
      <span>{formatMilliValue(nutrients.energyKcalMilli, 0)} kcal</span>
      <span>· P {formatMilliValue(nutrients.proteinGramsMilli)} g</span>
      <span>· C {formatMilliValue(nutrients.carbsGramsMilli)} g</span>
      <span>· G {formatMilliValue(nutrients.fatGramsMilli)} g</span>
    </span>
  );
}

export function PanelHeader({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-2 border-b border-(--workspace-border) p-4 sm:px-5">
      <h2 id={id} className={`${ui.panelTitle} wrap-anywhere`}>{title}</h2>
      {children}
    </header>
  );
}
