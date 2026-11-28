"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { TaskWorkspace } from "../hooks/use-task-workspace";
import { isValidLocationEntryDraft, locationMatchesQuery, type LocationEntry, type LocationEntryDraft } from "../lib/locations";
import styles from "../modules/agenda/agenda.module.css";
import ViewIcon from "./view-icon";
import ui from "./workspace-screen.module.css";

const emptyDraft = (date: string): LocationEntryDraft => ({
  date,
  startTime: "09:00",
  endTime: "10:00",
  plannedLocation: "",
  actualLocation: "",
  notes: "",
});

const inputClass = `${ui.control} w-full px-3`;
const primaryClass = `${ui.button} ${ui.primary}`;
type EditorState = { mode: "new" } | { mode: "edit" | "record"; entry: LocationEntry };

function EntryEditor({ editor, date, onSave, onCancel }: {
  editor: EditorState;
  date: string;
  onSave: (draft: LocationEntryDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<LocationEntryDraft>(() => editor.mode === "new" ? emptyDraft(date) : editor.entry);
  const [showError, setShowError] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const title = editor.mode === "new" ? "Añadir horario" : editor.mode === "record" ? "Registrar dónde estuve" : "Editar horario";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement;
    dialog.showModal();
    firstFieldRef.current?.focus();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidLocationEntryDraft(draft)) {
      setShowError(true);
      return;
    }
    onSave(draft);
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onCancel(); }}
      className={`${ui.dialog} m-auto w-[calc(100%-2rem)] max-w-xl border shadow-2xl backdrop:bg-[#050812]/75`}>
      <header className="flex items-center justify-between gap-3 border-b border-(--workspace-border) p-4 sm:px-5">
        <h2 id={titleId} className={ui.panelTitle}>{title}</h2>
        <button type="button" onClick={onCancel} aria-label="Cerrar" className={`${ui.button} ${ui.iconButton} shrink-0`}>×</button>
      </header>
      <form onSubmit={submit} className="grid gap-4 p-4 sm:p-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <label className={`${ui.label} col-span-2 sm:col-span-1`}>Día
            <input required type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} className={inputClass} />
          </label>
          <label className={ui.label}>Desde
            <input required type="time" value={draft.startTime} onChange={(event) => setDraft({ ...draft, startTime: event.target.value })} className={inputClass} />
          </label>
          <label className={ui.label}>Hasta
            <input required type="time" value={draft.endTime} onChange={(event) => setDraft({ ...draft, endTime: event.target.value })} className={inputClass} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={ui.label}>Dónde debo estar
            <input required ref={editor.mode !== "record" ? firstFieldRef : undefined} value={draft.plannedLocation} onChange={(event) => setDraft({ ...draft, plannedLocation: event.target.value })} placeholder="Ej. Biblioteca" className={inputClass} />
          </label>
          <label className={ui.label}>Dónde estuve
            <input ref={editor.mode === "record" ? firstFieldRef : undefined} value={draft.actualLocation} onChange={(event) => setDraft({ ...draft, actualLocation: event.target.value })} placeholder="Podés completarlo después" className={inputClass} />
          </label>
        </div>
        <label className={ui.label}>Nota opcional
          <textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} rows={2} className={`${inputClass} resize-y py-2`} />
        </label>
        {showError ? <p role="alert" className="text-sm text-[#ffb5a9]">Revisá la fecha, el lugar previsto y que la hora final sea posterior a la inicial.</p> : null}
        <div className="flex flex-wrap justify-end gap-2 border-t border-(--workspace-border) pt-4">
          <button type="button" onClick={onCancel} className={ui.button}>Cancelar</button>
          <button type="submit" className={primaryClass}>Guardar franja</button>
        </div>
      </form>
    </dialog>
  );
}

export default function LocationsView({ workspace, searchQuery, date, onSelectDate }: {
  workspace: TaskWorkspace;
  searchQuery: string;
  date: string;
  onSelectDate: (date: string) => void;
}) {
  const [editing, setEditing] = useState<EditorState | null>(null);
  const dayEntries = workspace.locationEntries
    .filter((entry) => entry.date === date && locationMatchesQuery(entry, searchQuery))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const recorded = dayEntries.filter((entry) => entry.actualLocation).length;
  const matchesPlan = (entry: LocationEntry) => entry.actualLocation && entry.actualLocation.toLocaleLowerCase("es") === entry.plannedLocation.toLocaleLowerCase("es");
  const matched = dayEntries.filter(matchesPlan).length;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.38fr)]">
      <section aria-labelledby="agenda-route" className={ui.panel}>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-(--workspace-border) p-4 sm:px-5">
          <h2 id="agenda-route" className={ui.panelTitle}>Recorrido del día</h2>
          <button type="button" onClick={() => setEditing({ mode: "new" })} className={primaryClass}><span aria-hidden="true">+</span> Añadir horario</button>
        </header>
        {dayEntries.length ? (
          <ol className="divide-y divide-(--workspace-border)">
            {dayEntries.map((entry) => (
              <li key={entry.id} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-2 p-3 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-4 sm:p-4">
                <div className="flex min-w-0 flex-col items-center pt-3 font-mono text-xs tabular-nums">
                  <time dateTime={entry.startTime} className="font-semibold text-(--workspace-ink)">{entry.startTime}</time>
                  <span aria-hidden="true" className={`my-1 h-4 w-px ${entry.actualLocation ? "bg-(--success)" : "bg-(--accent)"}`} />
                  <time dateTime={entry.endTime} className="text-(--workspace-muted)">{entry.endTime}</time>
                </div>
                <article className={`${ui.inset} min-w-0 space-y-3 border p-3 sm:p-4`}>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex min-w-0 gap-2">
                      <ViewIcon view="locations" className="mt-0.5 size-4 shrink-0 text-(--accent)" />
                      <div className="min-w-0">
                        <p className="text-xs text-(--workspace-muted)">Previsto</p>
                        <p className="mt-1 wrap-anywhere text-sm font-semibold">{entry.plannedLocation}</p>
                      </div>
                    </div>
                    <div className="flex min-w-0 gap-2">
                      <ViewIcon view="completed" className={`mt-0.5 size-4 shrink-0 ${entry.actualLocation ? "text-(--success)" : "text-(--workspace-muted)"}`} />
                      <div className="min-w-0">
                        <p className="text-xs text-(--workspace-muted)">Estuve en</p>
                        {entry.actualLocation ? (
                          <p className="mt-1 wrap-anywhere text-sm font-semibold">{entry.actualLocation}</p>
                        ) : (
                          <button type="button" onClick={() => setEditing({ mode: "record", entry })} className={`${ui.backLink} inline-flex text-left`}>Registrar dónde estuve</button>
                        )}
                      </div>
                    </div>
                  </div>
                  {entry.notes ? <p className="wrap-anywhere whitespace-pre-wrap text-sm text-(--workspace-muted)">{entry.notes}</p> : null}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {entry.actualLocation ? (
                      <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${matchesPlan(entry) ? "border-[#366c58] text-(--success)" : "border-[#8a682f] text-(--warning)"}`}>
                        {matchesPlan(entry) ? "Coincide" : "Cambio"}
                      </span>
                    ) : null}
                    <div className="flex flex-wrap gap-2 sm:ml-auto">
                      <button type="button" onClick={() => setEditing({ mode: "edit", entry })} aria-label="Editar horario" className={ui.button}>Editar</button>
                      <button type="button" onClick={() => workspace.deleteLocationEntry(entry.id)} aria-label="Eliminar horario" className={`${ui.button} ${ui.danger}`}>Eliminar</button>
                    </div>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        ) : (
          <p className="p-5 text-sm text-(--workspace-muted)" role="status">{searchQuery.trim() ? "No hay horarios que coincidan con la búsqueda." : "Todavía no hay horarios para esta fecha."}</p>
        )}
      </section>

      <aside aria-labelledby="agenda-balance" className={`${ui.panel} overflow-hidden`}>
        <h2 id="agenda-balance" className={`${ui.panelTitle} border-b border-(--workspace-border) p-4`}>Balance del día</h2>
        <dl className="grid grid-cols-2 gap-4 p-4">
          <div><dt className="text-sm text-(--workspace-muted)">Franjas</dt><dd className="mt-1 font-mono text-2xl font-semibold tabular-nums">{dayEntries.length}</dd></div>
          <div><dt className="text-sm text-(--workspace-muted)">Registradas</dt><dd className="mt-1 font-mono text-2xl font-semibold text-(--accent) tabular-nums">{recorded}</dd></div>
        </dl>
        {recorded > 0 ? (
          <div className="mx-4 border-t border-(--workspace-border) pb-4 pt-3">
            <p className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="text-(--workspace-muted)">Coinciden con el plan</span>
              <span className="font-mono tabular-nums">{matched} de {recorded}</span>
            </p>
            <progress aria-label="Franjas registradas que coinciden con el plan" value={matched} max={recorded} className={`${styles.progress} mt-2`} />
          </div>
        ) : null}
      </aside>

      {editing ? (
        <EntryEditor editor={editing} date={date} onCancel={() => setEditing(null)} onSave={(draft) => {
          if (editing.mode === "new") workspace.addLocationEntry(draft);
          else workspace.updateLocationEntry(editing.entry.id, draft);
          onSelectDate(draft.date);
          setEditing(null);
        }} />
      ) : null}
    </div>
  );
}
