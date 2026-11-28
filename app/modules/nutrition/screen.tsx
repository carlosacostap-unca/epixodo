"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import ui from "../../components/workspace-screen.module.css";
import { useWorkspace, WorkspaceLoading } from "../../components/workspace-provider";
import { isValidDateOnly } from "../../lib/tasks";
import { FoodForm, MealForm, ProfileForm, RecipeForm } from "./forms";
import styles from "./nutrition.module.css";
import { inputClass, primaryClass } from "./ui";
import { LibraryView, ShoppingView, TodayView, WeekView } from "./views";

const tabs = [
  { key: "today", label: "Hoy" },
  { key: "week", label: "Plan semanal" },
  { key: "library", label: "Biblioteca" },
  { key: "shopping", label: "Compras" },
] as const;

export type NutritionDialogState =
  | { kind: "profile" }
  | { kind: "food" | "recipe"; id: string | null }
  | { kind: "plan" | "intake"; id: string | null; date: string }
  | { kind: "copy"; id: string; date: string }
  | { kind: "water"; id: string; amountMl: number };

export default function NutritionScreen() {
  const workspace = useWorkspace();
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>("today");
  const [date, setDate] = useState(workspace.today);
  const [weekDate, setWeekDate] = useState(workspace.today);
  const [modal, setModal] = useState<NutritionDialogState | null>(null);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (!searchRef.current || event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"))) return;
      event.preventDefault();
      searchRef.current.focus();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  if (!workspace.isLoaded) return <WorkspaceLoading />;

  const close = () => setModal(null);

  function renderDialog() {
    if (!modal) return null;
    switch (modal.kind) {
      case "profile":
        return <NutritionDialog title="Objetivos y restricciones" onClose={close}><ProfileForm workspace={workspace} onClose={close} /></NutritionDialog>;
      case "food": {
        const food = workspace.nutritionFoods.find(({ id }) => id === modal.id) ?? null;
        return <NutritionDialog title={food?.name ?? "Nuevo alimento"} onClose={close}><FoodForm food={food} workspace={workspace} onClose={close} /></NutritionDialog>;
      }
      case "recipe": {
        const recipe = workspace.nutritionRecipes.find(({ id }) => id === modal.id) ?? null;
        return <NutritionDialog title={recipe?.name ?? "Nueva preparación"} onClose={close}><RecipeForm recipe={recipe} workspace={workspace} onClose={close} /></NutritionDialog>;
      }
      case "plan": {
        const item = workspace.nutritionPlanItems.find(({ id }) => id === modal.id) ?? null;
        return (
          <NutritionDialog title={item ? "Editar comida" : "Añadir comida"} onClose={close}>
            <MealForm mode="plan" item={item} date={modal.date} workspace={workspace} onClose={close} />
          </NutritionDialog>
        );
      }
      case "intake": {
        const entry = workspace.nutritionIntakeEntries.find(({ id }) => id === modal.id) ?? null;
        return (
          <NutritionDialog title={entry ? "Editar registro" : "Registrar consumo"} onClose={close}>
            <MealForm mode="intake" item={entry} date={modal.date} workspace={workspace} onClose={close} />
          </NutritionDialog>
        );
      }
      case "copy":
        return (
          <NutritionDialog title="Copiar comida" onClose={close}>
            <form className="grid gap-4" onSubmit={(event) => {
              event.preventDefault();
              const target = new FormData(event.currentTarget).get("date");
              if (typeof target === "string" && isValidDateOnly(target)) {
                workspace.copyNutritionPlanItem(modal.id, target);
                close();
              }
            }}>
              <label className={ui.label}>Fecha de destino
                <input name="date" type="date" defaultValue={modal.date} className={inputClass} required />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={close} className={ui.button}>Cancelar</button>
                <button type="submit" className={primaryClass}>Copiar comida</button>
              </div>
            </form>
          </NutritionDialog>
        );
      case "water":
        return (
          <NutritionDialog title="Editar agua" onClose={close}>
            <form className="grid gap-4" onSubmit={(event) => {
              event.preventDefault();
              const amountMl = Number(new FormData(event.currentTarget).get("amount"));
              if (Number.isSafeInteger(amountMl) && amountMl > 0) {
                workspace.updateNutritionHydration(modal.id, { amountMl });
                close();
              }
            }}>
              <label className={ui.label}>Mililitros de agua
                <input name="amount" type="number" min={1} max={Number.MAX_SAFE_INTEGER} defaultValue={modal.amountMl} className={inputClass} required />
              </label>
              <div className="flex flex-wrap justify-end gap-2">
                <button type="button" onClick={close} className={ui.button}>Cancelar</button>
                <button type="submit" className={primaryClass}>Guardar cambios</button>
              </div>
            </form>
          </NutritionDialog>
        );
    }
  }

  return (
    <main className={`${ui.screen} ${styles.screen}`}>
      <div className={ui.frame}>
        <header className={ui.header}>
          <div className={ui.heading}>
            <h1 className={ui.title}>Nutrición</h1>
            <button type="button" onClick={() => setModal({ kind: "profile" })} className={ui.button}>Objetivos</button>
          </div>
          <div role="group" aria-label="Vistas de Nutrición" className={ui.tabs}>
            {tabs.map(({ key, label }) => (
              <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)} className={ui.tab}>{label}</button>
            ))}
          </div>
        </header>
        {tab === "today" ? <TodayView workspace={workspace} date={date} setDate={setDate} openDialog={setModal} /> : null}
        {tab === "week" ? <WeekView workspace={workspace} weekDate={weekDate} setWeekDate={setWeekDate} openDialog={setModal} /> : null}
        {tab === "library" ? (
          <div className="grid gap-5">
            <div className="flex flex-wrap items-end gap-2">
              <label className={`${ui.label} max-w-sm min-w-36 flex-1`}>Buscar alimentos y preparaciones
                <input ref={searchRef} type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-keyshortcuts="/" className={inputClass} />
              </label>
              {search.trim() ? (
                <button type="button" onClick={() => { setSearch(""); searchRef.current?.focus(); }} className={ui.button}>Limpiar búsqueda</button>
              ) : null}
            </div>
            <LibraryView workspace={workspace} searchQuery={search} openDialog={setModal} />
          </div>
        ) : null}
        {tab === "shopping" ? <ShoppingView workspace={workspace} /> : null}
        {renderDialog()}
      </div>
    </main>
  );
}

function NutritionDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("form input:not([disabled]), form select:not([disabled])")?.focus();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
      className={`${ui.dialog} m-auto w-[calc(100%-2rem)] max-w-2xl border shadow-2xl backdrop:bg-[#050812]/75`}>
      <header className="flex items-center justify-between gap-3 border-b border-(--workspace-border) p-4 sm:px-5">
        <h2 id={titleId} className={`${ui.panelTitle} min-w-0 wrap-anywhere`}>{title}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className={`${ui.button} ${ui.iconButton} shrink-0`}>×</button>
      </header>
      <div className="p-4 sm:p-5">{children}</div>
    </dialog>
  );
}
