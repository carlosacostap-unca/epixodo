"use client";

import { useState, type FormEvent } from "react";
import ui from "../../components/workspace-screen.module.css";
import type { TaskWorkspace } from "../../hooks/use-task-workspace";
import {
  addDaysDateOnly,
  formatMilliValue,
  formatNutritionQuantity,
  getMealTypeLabel,
  getMondayDateOnly,
  getPlanItemLabel,
  getPlanItemNutrients,
  getRecipeNutrientsPerServing,
  getWeekDates,
  milliValueToInput,
  parseMilliValue,
} from "../../lib/nutrition";
import { isValidDateOnly } from "../../lib/tasks";
import type { NutritionDialogState } from "./screen";
import styles from "./nutrition.module.css";
import { dangerClass, inputClass, NutrientLine, PanelHeader, primaryClass } from "./ui";

const shortDate = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
const longDate = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" });
const weekday = new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", month: "short" });

function formatDate(date: string, format: Intl.DateTimeFormat) {
  return format.format(new Date(`${date}T12:00:00`));
}

type ViewProps = {
  workspace: TaskWorkspace;
  openDialog: (dialog: NutritionDialogState) => void;
};

const rowsClass = "divide-y divide-(--workspace-border)";
const rowClass = "flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-5";
const titleLinkClass = "inline-flex min-h-11 items-center wrap-anywhere text-left text-sm font-semibold underline-offset-4 hover:text-(--accent) hover:underline";
const removeClass = `${dangerClass} ${ui.iconButton}`;

function GoalsProgress({ workspace, date }: { workspace: TaskWorkspace; date: string }) {
  const { consumed, hydrationMl } = workspace.getNutritionSummary(date);
  const profile = workspace.nutritionProfile;
  const metrics = [
    ["Energía", consumed.energyKcalMilli, profile?.energyGoalKcalMilli, "kcal"],
    ["Proteínas", consumed.proteinGramsMilli, profile?.proteinGoalGramsMilli, "g"],
    ["Carbohidratos", consumed.carbsGramsMilli, profile?.carbsGoalGramsMilli, "g"],
    ["Grasas", consumed.fatGramsMilli, profile?.fatGoalGramsMilli, "g"],
    ["Fibra", consumed.fiberGramsMilli, profile?.fiberGoalGramsMilli, "g"],
    ["Agua", hydrationMl * 1000, profile?.waterGoalMl ? profile.waterGoalMl * 1000 : null, "ml"],
  ] as const;
  const configured = metrics.flatMap(([label, value, goal, unit]) => goal ? [{ label, value, goal, unit }] : []);
  return (
    <section aria-labelledby="nutrition-progress" className={`${ui.panel} overflow-hidden`}>
      <PanelHeader id="nutrition-progress" title="Avance del día" />
      {configured.length ? (
        <dl className="grid grid-cols-2 gap-px bg-(--workspace-border) md:grid-cols-3 xl:grid-cols-6">
          {configured.map(({ label, value, goal, unit }) => {
            const digits = unit === "ml" || unit === "kcal" ? 0 : 1;
            return (
              <div key={label} className="grid min-w-0 content-start gap-2 bg-(--workspace-surface) p-3 sm:p-4">
                <dt className="text-sm font-medium text-(--workspace-muted)">{label}</dt>
                <dd className="wrap-anywhere font-mono text-sm font-semibold tabular-nums">
                  {formatMilliValue(value, digits)} <span className="font-normal text-(--workspace-muted)">/ {formatMilliValue(goal, digits)} {unit}</span>
                  <span className={`mt-1 block text-xs ${value > goal ? "text-[#ffb5a9]" : "text-(--accent)"}`}>{Math.round(value / goal * 100)}%</span>
                  <progress aria-label={`Avance de ${label.toLocaleLowerCase("es")}`} max={goal} value={Math.min(value, goal)} className={`${styles.progress} mt-2`} />
                </dd>
              </div>
            );
          })}
        </dl>
      ) : (
        <p className="px-4 py-4 text-sm text-(--workspace-muted) sm:px-5">Definí tus objetivos para ver el avance del día.</p>
      )}
    </section>
  );
}

export function TodayView({ workspace, date, setDate, openDialog }: ViewProps & { date: string; setDate: (date: string) => void }) {
  const summary = workspace.getNutritionSummary(date);
  const planned = workspace.nutritionPlanItems.filter((item) => item.date === date);
  const consumed = workspace.nutritionIntakeEntries.filter((entry) => entry.date === date);

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <time dateTime={date} className={`${ui.panelTitle} first-letter:uppercase`}>{formatDate(date, longDate)}</time>
        <label className={ui.label}>Elegir fecha
          <input type="date" value={date} onChange={(event) => {
            if (isValidDateOnly(event.target.value)) setDate(event.target.value);
          }} className={inputClass} />
        </label>
      </div>
      <GoalsProgress workspace={workspace} date={date} />
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-labelledby="nutrition-planned" className={ui.panel}>
          <PanelHeader id="nutrition-planned" title="Comidas planificadas">
            <button type="button" onClick={() => openDialog({ kind: "plan", id: null, date })} className={primaryClass}>+ Comida</button>
          </PanelHeader>
          {planned.length ? (
            <ul className={rowsClass}>
              {planned.map((item) => (
                <li key={item.id} className={rowClass}>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-(--workspace-muted)">{getMealTypeLabel(item.mealType)}</p>
                    <button type="button" onClick={() => openDialog({ kind: "plan", id: item.id, date })} className={titleLinkClass}>
                      {getPlanItemLabel(item, workspace.nutritionFoods, workspace.nutritionRecipes)}
                    </button>
                    <NutrientLine nutrients={getPlanItemNutrients(item, workspace.nutritionFoods, workspace.nutritionRecipes)} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => workspace.consumeNutritionPlanItem(item.id)} className={ui.button}>
                      {consumed.some((entry) => entry.planItemId === item.id) ? "Registrar otra vez" : "Registrar"}
                    </button>
                    <button type="button" aria-label="Eliminar del plan" onClick={() => {
                      if (window.confirm("¿Quitar esta comida del plan?")) workspace.deleteNutritionPlanItem(item.id);
                    }} className={removeClass}>×</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm text-(--workspace-muted) sm:px-5">Todavía no planificaste comidas para esta fecha.</p>}
          <div className="border-t border-(--workspace-border) px-4 py-3 sm:px-5">
            <p className="mb-1 text-xs font-semibold">Total planificado</p>
            <NutrientLine nutrients={summary.planned} />
          </div>
        </section>
        <section aria-labelledby="nutrition-intake" className={ui.panel}>
          <PanelHeader id="nutrition-intake" title="Consumos registrados">
            <button type="button" onClick={() => openDialog({ kind: "intake", id: null, date })} className={ui.button}>+ Consumo</button>
          </PanelHeader>
          {consumed.length ? (
            <ul className={rowsClass}>
              {consumed.map((entry) => (
                <li key={entry.id} className={rowClass}>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-(--workspace-muted)">{getMealTypeLabel(entry.mealType)}</p>
                    <button type="button" onClick={() => openDialog({ kind: "intake", id: entry.id, date })} className={titleLinkClass}>{entry.description}</button>
                    <NutrientLine nutrients={entry} />
                  </div>
                  <button type="button" aria-label="Eliminar consumo" onClick={() => {
                    if (window.confirm("¿Eliminar este registro?")) workspace.deleteNutritionIntake(entry.id);
                  }} className={removeClass}>×</button>
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm text-(--workspace-muted) sm:px-5">Todavía no registraste consumos.</p>}
          <div className="border-t border-(--workspace-border) px-4 py-3 sm:px-5">
            <p className="mb-1 text-xs font-semibold">Total registrado</p>
            <NutrientLine nutrients={summary.consumed} />
          </div>
        </section>
      </div>
      <HydrationView workspace={workspace} date={date} openDialog={openDialog} total={summary.hydrationMl} />
    </div>
  );
}

function HydrationView({ workspace, date, openDialog, total }: ViewProps & { date: string; total: number }) {
  const entries = workspace.nutritionHydrationEntries.filter((entry) => entry.date === date);
  const [amount, setAmount] = useState("250");
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountMl = Number(amount);
    if (!Number.isSafeInteger(amountMl) || amountMl <= 0) {
      setError("Ingresá una cantidad entera de mililitros mayor que cero.");
      return;
    }
    setError("");
    workspace.addNutritionHydration({ date, amountMl });
  }

  return (
    <section aria-labelledby="nutrition-hydration" className={ui.panel}>
      <PanelHeader id="nutrition-hydration" title="Hidratación">
        <p className="font-mono text-lg font-semibold text-(--accent) tabular-nums">{total} ml</p>
      </PanelHeader>
      <form onSubmit={submit} className="p-4 sm:px-5">
        <div className="flex flex-wrap items-end gap-2">
          <label className={`${ui.label} max-w-40 min-w-28 flex-1`}>Mililitros de agua
            <input inputMode="numeric" value={amount} onChange={(event) => { setAmount(event.target.value); setError(""); }} className={inputClass} />
          </label>
          <button type="submit" className={ui.button}>Sumar agua</button>
        </div>
        {error ? <p role="alert" className="mt-2 text-sm text-[#ffb5a9]">{error}</p> : null}
      </form>
      {entries.length ? (
        <ul className={`${rowsClass} border-t border-(--workspace-border)`}>
          {entries.map((entry) => (
            <li key={entry.id} className={rowClass}>
              <span className="font-mono text-sm font-semibold tabular-nums">{entry.amountMl} ml</span>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openDialog({ kind: "water", id: entry.id, amountMl: entry.amountMl })} className={ui.button}>Editar agua</button>
                <button type="button" aria-label="Eliminar agua" onClick={() => workspace.deleteNutritionHydration(entry.id)} className={removeClass}>×</button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function WeekView({ workspace, weekDate, setWeekDate, openDialog }: ViewProps & { weekDate: string; setWeekDate: (date: string) => void }) {
  const dates = getWeekDates(weekDate);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={ui.panelTitle}>{formatDate(dates[0], shortDate)} — {formatDate(dates[6], shortDate)}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-label="Semana anterior" onClick={() => setWeekDate(addDaysDateOnly(weekDate, -7))} className={`${ui.button} ${ui.iconButton}`}>←</button>
          <button type="button" aria-label="Semana siguiente" onClick={() => setWeekDate(addDaysDateOnly(weekDate, 7))} className={`${ui.button} ${ui.iconButton}`}>→</button>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {dates.map((date) => {
          const items = workspace.nutritionPlanItems.filter((item) => item.date === date);
          return (
            <section key={date} aria-labelledby={`nutrition-week-${date}`} className={`${ui.panel} overflow-hidden`}>
              <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-(--workspace-border) p-2.5 ${date === workspace.today ? "bg-(--workspace-selection)" : ""}`}>
                <h2 id={`nutrition-week-${date}`} className="text-sm font-semibold first-letter:uppercase">
                  <time dateTime={date} aria-current={date === workspace.today ? "date" : undefined}>{formatDate(date, weekday)}</time>
                </h2>
                <button type="button" onClick={() => openDialog({ kind: "plan", id: null, date })} aria-label={`Añadir comida el ${date}`} className={`${ui.button} ${ui.iconButton}`}>+</button>
              </div>
              {items.length ? (
                <ul className="grid gap-2 p-2.5">
                  {items.map((item) => (
                    <li key={item.id} className={`${ui.inset} min-w-0 border p-2.5`}>
                      <p className="text-xs text-(--workspace-muted)">{getMealTypeLabel(item.mealType)}</p>
                      <button type="button" onClick={() => openDialog({ kind: "plan", id: item.id, date })} className={titleLinkClass}>
                        {getPlanItemLabel(item, workspace.nutritionFoods, workspace.nutritionRecipes)}
                      </button>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => openDialog({ kind: "copy", id: item.id, date: addDaysDateOnly(date, 1) })} className={ui.button}>Copiar</button>
                        <button type="button" aria-label="Quitar del plan" onClick={() => {
                          if (window.confirm("¿Quitar del plan?")) workspace.deleteNutritionPlanItem(item.id);
                        }} className={removeClass}>×</button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <p className="p-3 text-xs text-(--workspace-muted)">Sin comidas planificadas.</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function LibraryView({ workspace, searchQuery, openDialog }: ViewProps & { searchQuery: string }) {
  const query = searchQuery.trim().toLocaleLowerCase("es");
  const foods = workspace.nutritionFoods.filter((item) => item.name.toLocaleLowerCase("es").includes(query));
  const recipes = workspace.nutritionRecipes.filter((item) => item.name.toLocaleLowerCase("es").includes(query));
  const groups = [
    {
      id: "nutrition-foods", title: "Alimentos", kind: "food" as const, action: "+ Alimento",
      enabled: true, empty: "Todavía no hay alimentos en la biblioteca.",
      items: foods.map((food) => ({ id: food.id, name: food.name, quantity: formatNutritionQuantity(food.referenceQuantityMilli, food.unit), detail: "", nutrients: food })),
    },
    {
      id: "nutrition-recipes", title: "Preparaciones", kind: "recipe" as const, action: "+ Preparación",
      enabled: !!workspace.nutritionFoods.length, empty: "Todavía no hay preparaciones en la biblioteca.",
      items: recipes.map((recipe) => ({
        id: recipe.id, name: recipe.name, quantity: `${formatMilliValue(recipe.servingsMilli)} porciones`,
        detail: `${recipe.ingredients.length} ${recipe.ingredients.length === 1 ? "ingrediente" : "ingredientes"}`,
        nutrients: getRecipeNutrientsPerServing(recipe, workspace.nutritionFoods),
      })),
    },
  ];
  return (
    <div className="grid gap-5">
      {groups.map(({ id, title, kind, action, enabled, empty, items }) => (
        <section key={id} aria-labelledby={id} className={ui.panel}>
          <PanelHeader id={id} title={title}>
            <button type="button" disabled={!enabled} onClick={() => openDialog({ kind, id: null })} className={kind === "food" ? primaryClass : ui.button}>{action}</button>
          </PanelHeader>
          {items.length ? (
            <ul className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 sm:px-5">
              {items.map((item) => (
                <li key={item.id} className="min-w-0">
                  <button type="button" onClick={() => openDialog({ kind, id: item.id })} className={`${ui.panel} ${styles.cardLink} grid h-full w-full content-start gap-2 p-3 text-left`}>
                    <span className="wrap-anywhere text-sm font-semibold">{item.name}</span>
                    <span className="wrap-anywhere font-mono text-xs text-(--accent)">{item.quantity}</span>
                    {item.detail ? <span className="text-xs text-(--workspace-muted)">{item.detail}</span> : null}
                    <NutrientLine nutrients={item.nutrients} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-(--workspace-muted) sm:px-5">{query ? "No hay coincidencias en esta sección." : empty}</p>
          )}
        </section>
      ))}
    </div>
  );
}

export function ShoppingView({ workspace }: { workspace: TaskWorkspace }) {
  const monday = getMondayDateOnly(workspace.today);
  const [startDate, setStartDate] = useState(monday);
  const [endDate, setEndDate] = useState(addDaysDateOnly(monday, 6));
  const [manual, setManual] = useState("");
  const [error, setError] = useState("");
  const list = workspace.nutritionShoppingLists[0];

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidDateOnly(startDate) || !isValidDateOnly(endDate) || startDate > endDate) {
      setError("Elegí un intervalo válido.");
      return;
    }
    if (list && !window.confirm("Esto reemplazará la lista más reciente y sus marcas. ¿Continuar?")) return;
    setError("");
    workspace.generateNutritionShopping(startDate, endDate, list?.id);
  }

  return (
    <div className="grid gap-5">
      <section aria-labelledby="nutrition-shopping-range" className={ui.panel}>
        <PanelHeader id="nutrition-shopping-range" title="Compras del plan" />
        <form onSubmit={generate} className="p-4 sm:px-5">
          <div className="flex flex-wrap items-end gap-2">
            <label className={ui.label}>Desde
              <input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setError(""); }} className={inputClass} />
            </label>
            <label className={ui.label}>Hasta
              <input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setError(""); }} className={inputClass} />
            </label>
            <button type="submit" className={primaryClass}>{list ? "Regenerar lista" : "Generar lista"}</button>
          </div>
          {error ? <p role="alert" className="mt-2 text-sm text-[#ffb5a9]">{error}</p> : null}
        </form>
      </section>
      {list ? (
        <section aria-labelledby="nutrition-shopping-list" className={ui.panel}>
          <PanelHeader id="nutrition-shopping-list" title={list.name}>
            <button type="button" onClick={() => {
              if (window.confirm("¿Eliminar esta lista?")) workspace.deleteNutritionShoppingList(list.id);
            }} className={dangerClass}>Eliminar lista</button>
          </PanelHeader>
          {list.items.length ? (
            <ul className={rowsClass}>
              {list.items.map((item) => (
                <li key={item.id} className={rowClass}>
                  <label className="flex min-h-11 min-w-0 items-center gap-3">
                    <input type="checkbox" checked={item.checked} onChange={(event) => workspace.updateNutritionShoppingItem(list.id, item.id, { checked: event.target.checked })} aria-label={`Marcar ${item.label}`} className="size-4 shrink-0 accent-(--accent)" />
                    <span className={`wrap-anywhere text-sm font-semibold ${item.checked ? "text-(--workspace-muted) line-through" : ""}`}>{item.label}</span>
                  </label>
                  <div className="flex min-w-0 items-center gap-2">
                    <input aria-label={`Cantidad de ${item.label}`} inputMode="decimal" defaultValue={milliValueToInput(item.quantityMilli)} onBlur={(event) => {
                      const value = parseMilliValue(event.target.value);
                      if (value) workspace.updateNutritionShoppingItem(list.id, item.id, { quantityMilli: value });
                      else event.target.value = milliValueToInput(item.quantityMilli);
                    }} className={`${ui.control} w-20 px-2 font-mono`} />
                    <span className="text-xs text-(--workspace-muted)">{item.unit === "unit" ? "unid." : item.unit}</span>
                    <button type="button" onClick={() => workspace.deleteNutritionShoppingItem(list.id, item.id)} aria-label={`Eliminar ${item.label}`} className={removeClass}>×</button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="p-4 text-sm text-(--workspace-muted) sm:px-5">La lista está vacía.</p>}
          <form onSubmit={(event) => {
            event.preventDefault();
            if (!manual.trim()) return;
            workspace.addNutritionShoppingItem(list.id, { label: manual, quantityMilli: 1000, unit: "unit" });
            setManual("");
          }} className="flex flex-wrap items-end gap-2 border-t border-(--workspace-border) p-4 sm:px-5">
            <label className={`${ui.label} max-w-sm min-w-36 flex-1`}>Artículo manual
              <input value={manual} onChange={(event) => setManual(event.target.value)} className={inputClass} />
            </label>
            <button type="submit" disabled={!manual.trim()} className={ui.button}>Agregar</button>
          </form>
        </section>
      ) : <p className="px-1 text-sm text-(--workspace-muted)">Elegí un intervalo para generar la lista a partir de tus comidas planificadas.</p>}
    </div>
  );
}
