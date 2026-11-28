"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import type { TaskWorkspace } from "../hooks/use-task-workspace";
import { getIdealDayGoals, getPreviousIdealDayDates, idealDayGoalMatchesQuery, isIdealDayGoalAlreadyAdded, type IdealDayGoal, type IdealDayGoalDraft } from "../lib/ideal-day";
import { formatAgendaDate } from "../modules/agenda/date-picker";
import styles from "../modules/agenda/agenda.module.css";
import ui from "./workspace-screen.module.css";

const fieldClass = `${ui.control} w-full px-3`;
const primaryClass = `${ui.button} ${ui.primary}`;

export default function IdealDayView({ workspace, searchQuery, date }: {
  workspace: TaskWorkspace;
  searchQuery: string;
  date: string;
}) {
  const goals = getIdealDayGoals(workspace.idealDayGoals, date);
  const completed = goals.filter((goal) => goal.completed).length;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.59fr)]">
      <section aria-labelledby="ideal-day-goals-heading" className={`${ui.panel} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--workspace-border) px-4 py-4 sm:px-5">
          <h2 id="ideal-day-goals-heading" className={ui.panelTitle}>Mis objetivos del día</h2>
          <p role="status" className="font-mono text-xs text-(--workspace-muted)">{completed} de {goals.length} {goals.length === 1 ? "completado" : "completados"}</p>
        </div>
        {goals.length > 0 ? <progress aria-label="Objetivos completados del día" value={completed} max={goals.length} className={styles.progress} /> : null}
        <DayGoals key={date} date={date} goals={goals} workspace={workspace} searchQuery={searchQuery} />
      </section>
      <div key={date} className="space-y-4">
        <section aria-label="Añadir objetivo" className={`${ui.panel} p-4 sm:p-5`}>
          <GoalForm date={date} onSave={(draft) => workspace.addIdealDayGoal(draft)} />
        </section>
        <ReusableGoals date={date} workspace={workspace} />
      </div>
    </div>
  );
}

function DayGoals({ date, goals, workspace, searchQuery }: { date: string; goals: IdealDayGoal[]; workspace: TaskWorkspace; searchQuery: string }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const visibleGoals = goals.filter((goal) => idealDayGoalMatchesQuery(goal, searchQuery));

  return (
    <div className="p-4 sm:p-5">
      {visibleGoals.length ? (
        <ul className="grid gap-3">
          {visibleGoals.map((goal) => (
            <li key={goal.id} className={`${ui.inset} border p-3 sm:p-4`}>
              {editingId === goal.id ? (
                <GoalForm date={date} goal={goal} onCancel={() => setEditingId(null)} onSave={(draft) => {
                  workspace.updateIdealDayGoal(goal.id, { title: draft.title, notes: draft.notes });
                  setEditingId(null);
                  return true;
                }} />
              ) : (
                <div className="flex items-start gap-3">
                  <label className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg border border-(--workspace-control-border)">
                    <input type="checkbox" checked={goal.completed} onChange={(event) => workspace.updateIdealDayGoal(goal.id, { completed: event.target.checked })} aria-label={`Marcar «${goal.title}» como ${goal.completed ? "pendiente" : "completado"}`} className="size-4 accent-(--accent)" />
                  </label>
                  <div className="min-w-0 flex-1">
                    <h3 className={`wrap-anywhere text-sm font-semibold ${goal.completed ? "text-(--workspace-muted) line-through" : ""}`}>{goal.title}</h3>
                    {goal.notes ? <p className="mt-2 wrap-anywhere whitespace-pre-wrap text-sm leading-6 text-(--workspace-muted)">{goal.notes}</p> : null}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => setEditingId(goal.id)} aria-label={`Editar objetivo: ${goal.title}`} className={ui.button}>Editar</button>
                      <button type="button" onClick={() => {
                        if (window.confirm(`¿Eliminar el objetivo «${goal.title}»?`)) workspace.deleteIdealDayGoal(goal.id);
                      }} aria-label={`Eliminar objetivo: ${goal.title}`} className={`${ui.button} ${ui.danger}`}>Eliminar</button>
                    </div>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 py-3 text-sm text-(--workspace-muted)" role="status">{searchQuery.trim() ? "No hay objetivos que coincidan con la búsqueda." : "Todavía no tenés objetivos para esta fecha."}</p>
      )}
    </div>
  );
}

function ReusableGoals({ date, workspace }: { date: string; workspace: TaskWorkspace }) {
  const [isOpen, setIsOpen] = useState(false);
  const previousDates = getPreviousIdealDayDates(workspace.idealDayGoals, date);
  const [chosenSourceDate, setSourceDate] = useState("");
  const sourceDate = previousDates.includes(chosenSourceDate) ? chosenSourceDate : previousDates[0] ?? "";
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const panelId = useId();
  const sourceGoals = getIdealDayGoals(workspace.idealDayGoals, sourceDate);
  const available = sourceGoals.filter((goal) => !isIdealDayGoalAlreadyAdded(goal, workspace.idealDayGoals, date));
  const selected = available.filter((goal) => selectedIds.includes(goal.id));
  const allSelected = available.length > 0 && selected.length === available.length;

  function copySelected() {
    if (!selected.length) return;
    workspace.reuseIdealDayGoals(date, selected.map((goal) => goal.id));
    setSelectedIds([]);
    setMessage("Objetivos añadidos a este día como pendientes.");
  }

  return (
    <div className={ui.panel}>
      <button type="button" aria-expanded={isOpen} aria-controls={panelId} onClick={() => setIsOpen((value) => !value)} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-semibold text-(--accent) hover:bg-(--workspace-hover)">
        <span>Reutilizar objetivos de días anteriores</span>
        <span aria-hidden="true">{isOpen ? "−" : "+"}</span>
      </button>
      {isOpen ? (
        <div id={panelId} className="grid gap-4 border-t border-(--workspace-border) p-4">
          {previousDates.length ? (
            <>
              <label className={ui.label}>
                Copiar desde
                <select value={sourceDate} onChange={(event) => {
                  setSourceDate(event.target.value);
                  setSelectedIds([]);
                  setMessage("");
                }} className={fieldClass}>
                  {previousDates.map((previousDate) => <option key={previousDate} value={previousDate}>{formatAgendaDate(previousDate, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</option>)}
                </select>
              </label>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-(--workspace-muted)">Elegí los objetivos que querés repetir.</p>
                <button type="button" disabled={!available.length} onClick={() => {
                  setSelectedIds(allSelected ? [] : available.map((goal) => goal.id));
                  setMessage("");
                }} className={ui.button}>{allSelected ? "Deseleccionar todos" : "Seleccionar todos"}</button>
              </div>
              <ul aria-label="Objetivos del día anterior elegido" className="grid gap-2 lg:max-h-80 lg:overflow-y-auto">
                {sourceGoals.map((goal) => {
                  const alreadyAdded = isIdealDayGoalAlreadyAdded(goal, workspace.idealDayGoals, date);
                  return (
                    <li key={goal.id}>
                      <label className={`flex min-h-12 items-start gap-3 rounded-lg border border-(--workspace-border) p-3 ${alreadyAdded ? "text-(--workspace-muted)" : "cursor-pointer hover:bg-(--workspace-hover)"}`}>
                        <input type="checkbox" disabled={alreadyAdded} checked={!alreadyAdded && selectedIds.includes(goal.id)} onChange={(event) => {
                          setSelectedIds((current) => event.target.checked ? [...current, goal.id] : current.filter((id) => id !== goal.id));
                          setMessage("");
                        }} aria-label={`Reutilizar: ${goal.title}`} className="mt-0.5 size-4 shrink-0 accent-(--accent)" />
                        <span className="grid min-w-0 gap-1">
                          <span className="break-words text-sm font-bold">{goal.title}</span>
                          {goal.notes ? <span className="wrap-anywhere whitespace-pre-wrap text-xs leading-5 text-(--workspace-muted)">{goal.notes}</span> : null}
                          {alreadyAdded ? <span className="text-xs text-(--success)">Ya está en este día</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" disabled={!selected.length} onClick={copySelected} className={primaryClass}>Añadir {selected.length || "los"} {selected.length === 1 ? "objetivo" : "objetivos"}</button>
                <p className="text-xs text-(--workspace-muted)">Se copiarán con sus notas y como pendientes.</p>
              </div>
            </>
          ) : <p className="text-sm leading-6 text-(--workspace-muted)">Todavía no tenés objetivos en fechas anteriores.</p>}
          {message ? <p role="status" className="text-sm text-(--success)">{message}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

function GoalForm({ date, goal, onSave, onCancel }: {
  date: string;
  goal?: IdealDayGoal;
  onSave: (draft: IdealDayGoalDraft) => boolean;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const [notes, setNotes] = useState(goal?.notes ?? "");
  const [error, setError] = useState("");
  const titleRef = useRef<HTMLInputElement>(null);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!onSave({ date, title, notes })) {
      setError("Escribí un objetivo de hasta 300 caracteres y notas de hasta 10.000 caracteres.");
      return;
    }
    setTitle("");
    setNotes("");
    setError("");
    if (!goal) titleRef.current?.focus();
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <fieldset className="grid min-w-0 gap-3">
        <label className={ui.label}>
          {goal ? "Objetivo" : "Nuevo objetivo"}
          <input ref={titleRef} required maxLength={300} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="¿Qué querés lograr?" className={fieldClass} autoFocus={Boolean(goal)} />
        </label>
        <label className={ui.label}>
          Notas <span className="sr-only">del objetivo</span>
          <textarea maxLength={10000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Agregá un detalle si lo necesitás (opcional)" rows={2} className={`${fieldClass} min-h-20 resize-y py-2`} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={!title.trim()} className={primaryClass}>{goal ? "Guardar cambios" : "Añadir objetivo"}</button>
          {onCancel ? <button type="button" onClick={onCancel} className={ui.button}>Cancelar</button> : null}
        </div>
      </fieldset>
      {error ? <p role="alert" className="text-sm text-[#ffb5a9]">{error}</p> : null}
    </form>
  );
}
