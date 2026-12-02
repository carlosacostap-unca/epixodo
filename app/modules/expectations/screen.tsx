"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import ui from "../../components/workspace-screen.module.css";
import { useWorkspace, WorkspaceLoading } from "../../components/workspace-provider";
import { isValidDateOnly, type Expectation, type ExpectationDraft, type ExpectationStatus } from "../../lib/tasks";
import { reminderForDates, type ItemReminder } from "../../lib/item-reminders";
import ItemReminderField, { ItemReminderTime } from "../../components/item-reminder-field";
import styles from "./expectations.module.css";

const fieldClass = `${ui.control} w-full px-3`;
const primaryClass = `${ui.button} ${ui.primary}`;
const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "numeric" });
const filters = [
  { value: "pending", label: "Pendientes" },
  { value: "resolved", label: "Historial" },
] as const;

const statuses = {
  pending: { label: "Programada", tone: "border-(--workspace-border) text-(--workspace-muted)" },
  overdue: { label: "Sin confirmar", tone: "border-[#8e5a55] bg-[#382526] text-[#ffb5a9]" },
  today: { label: "Para hoy", tone: "border-[#8a682f] bg-[#382a14] text-(--warning)" },
  occurred: { label: "Ocurrió", tone: "border-[#366c58] bg-[#142c25] text-(--success)" },
  not_occurred: { label: "No ocurrió", tone: "border-[#8e5a55] bg-[#382526] text-[#ffb5a9]" },
};

function statusFor(item: Expectation, today: string) {
  if (item.status !== "pending") return statuses[item.status];
  if (item.expectedDate < today) return statuses.overdue;
  if (item.expectedDate === today) return statuses.today;
  return statuses.pending;
}

export default function ExpectationsScreen({ initialExpectationId }: { initialExpectationId?: string }) {
  const workspace = useWorkspace();
  const [editingId, setEditingId] = useState(initialExpectationId ?? null);
  const [filter, setFilter] = useState<"pending" | "resolved">("pending");
  const [search, setSearch] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"))) return;
      if (!searchRef.current) return;
      event.preventDefault();
      searchRef.current.focus();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  if (!workspace.isLoaded) return <WorkspaceLoading />;

  const edited = workspace.expectations.find((item) => item.id === editingId);

  const pending = workspace.expectations.filter((item) => item.status === "pending");
  const summary = [
    { label: "Pendientes", value: pending.length, tone: "text-(--accent)" },
    { label: "Para hoy", value: pending.filter((item) => item.expectedDate === workspace.today).length, tone: "text-(--warning)" },
    { label: "Sin confirmar", value: pending.filter((item) => item.expectedDate < workspace.today).length, tone: "text-[#ffb5a9]" },
  ];
  const query = search.trim().toLocaleLowerCase("es");
  const visible = workspace.orderedExpectations.filter((item) =>
    (filter === "pending") === (item.status === "pending") &&
    (!query || [item.title, item.source, item.notes].join(" ").toLocaleLowerCase("es").includes(query)),
  );

  function changeStatus(item: Expectation, status: ExpectationStatus) {
    workspace.updateExpectationStatus(item.id, status);
    setAnnouncement(status === "pending" ? `«${item.title}» volvió a pendientes.` : `«${item.title}» pasó al historial.`);
  }

  return (
    <main className={`${ui.screen} ${styles.screen}`}>
      <div className={ui.frame}>
        <header className={`${ui.header} pb-4`}>
          <div className={ui.heading}>
            <h1 className={ui.title}>Esperas</h1>
            <button type="button" onClick={() => setEditingId("new")} className={primaryClass}>
              <span aria-hidden="true">+</span> Nueva espera
            </button>
          </div>
        </header>

        <div className="space-y-5">
          <section aria-label="Resumen de esperas" className={`${ui.panel} overflow-hidden`}>
            <dl className="grid grid-cols-3 gap-px bg-(--workspace-border)">
              {summary.map(({ label, value, tone }) => (
                <div key={label} className="flex min-w-0 flex-col justify-between gap-1 bg-(--workspace-surface) p-3 sm:px-5">
                  <dt className="text-sm text-(--workspace-muted)">{label}</dt>
                  <dd className={`font-mono text-xl font-semibold tabular-nums ${value ? tone : "text-(--workspace-muted)"}`}>{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-label="Listado de esperas" className={ui.panel}>
            <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-(--workspace-border) px-3 pt-3 sm:px-5">
              <div role="group" aria-label="Filtrar esperas" className="flex flex-wrap gap-x-1">
                {filters.map(({ label, value }) => (
                  <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className={ui.tab}>
                    {label}
                  </button>
                ))}
              </div>
              <div className="mb-3 flex w-full flex-wrap items-end gap-2 sm:w-auto">
                <label className={`${ui.label} min-w-36 flex-1 sm:w-64`}>
                  Buscar esperas
                  <input ref={searchRef} type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-keyshortcuts="/" className={fieldClass} />
                </label>
                {query ? <button type="button" onClick={() => { setSearch(""); searchRef.current?.focus(); }} className={ui.button}>Limpiar búsqueda</button> : null}
              </div>
            </div>
            <p role="status" className="sr-only">{announcement}</p>
            {visible.length ? (
              <ul className="divide-y divide-(--workspace-border)">
                {visible.map((item) => {
                  const status = statusFor(item, workspace.today);
                  return (
                    <li key={item.id} className="grid gap-3 p-4 lg:grid-cols-[8.25rem_minmax(0,1fr)_auto] lg:items-center lg:px-5">
                      <div className="flex flex-wrap items-center gap-2 lg:flex-col lg:items-start">
                        <time dateTime={item.expectedDate} className="font-mono text-xs text-(--workspace-muted) tabular-nums">
                          {dateFormat.format(new Date(`${item.expectedDate}T12:00:00`))}
                        </time>
                        <span className={`rounded-md border px-2 py-1 text-xs font-semibold ${status.tone}`}>{status.label}</span>
                      </div>
                      <div className="min-w-0">
                        <h2 className="wrap-anywhere font-semibold tracking-tight">{item.title}</h2>
                        {item.status === "pending" && item.reminder ? <p className="mt-1 text-xs text-(--workspace-muted)">Recordatorio <ItemReminderTime value={item.reminder} dates={{ date: item.expectedDate }} /></p> : null}
                        {item.source || item.quantity ? (
                          <p className="mt-1 wrap-anywhere text-xs text-(--workspace-muted)">
                            {item.source}{item.source && item.quantity ? " · " : ""}
                            {item.quantity ? <span className="font-mono tabular-nums">× {item.quantity}</span> : null}
                          </p>
                        ) : null}
                        {item.notes ? <p className="mt-2 wrap-anywhere whitespace-pre-wrap text-sm text-(--workspace-muted)">{item.notes}</p> : null}
                      </div>
                      <div className="flex flex-wrap gap-2 lg:justify-end">
                        <button type="button" onClick={() => setEditingId(item.id)} className={ui.button}>Editar</button>
                        {item.status === "pending" ? (
                          <>
                            <button type="button" onClick={() => changeStatus(item, "occurred")} className={ui.button}>Ocurrió</button>
                            <button type="button" onClick={() => changeStatus(item, "not_occurred")} className={ui.button}>No ocurrió</button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => changeStatus(item, "pending")} className={ui.button}>Volver a pendiente</button>
                            <button type="button" onClick={() => {
                              if (window.confirm(`¿Eliminar la espera «${item.title}»?`)) workspace.deleteExpectation(item.id);
                            }} className={`${ui.button} ${ui.danger}`}>Eliminar</button>
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-5 py-8 text-sm text-(--workspace-muted)">
                {query ? "No hay esperas que coincidan con la búsqueda." : filter === "pending" ? "No tenés esperas pendientes." : "Todavía no resolviste esperas."}
              </p>
            )}
          </section>
        </div>
        {edited || editingId === "new" ? (
          <ExpectationForm key={editingId} expectation={edited} today={workspace.today} onClose={() => setEditingId(null)} onSave={(draft) => {
            if (edited) workspace.updateExpectation(edited.id, draft);
            else workspace.addExpectation(draft);
            setFilter(edited && edited.status !== "pending" ? "resolved" : "pending");
            setSearch("");
            setAnnouncement(edited ? `«${draft.title.trim()}» se actualizó.` : `«${draft.title.trim()}» se agregó a pendientes.`);
            setEditingId(null);
          }} />
        ) : null}
      </div>
    </main>
  );
}

function ExpectationForm({ expectation, today, onSave, onClose }: {
  expectation?: Expectation;
  today: string;
  onSave: (draft: ExpectationDraft) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState("");
  const [expectedDate, setExpectedDate] = useState(expectation?.expectedDate ?? today);
  const [reminder, setReminder] = useState<ItemReminder | null>(expectation?.reminder ?? null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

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
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title") ?? "").trim();
    const quantityText = String(data.get("quantity") ?? "").trim();
    const quantity = quantityText ? Number(quantityText) : null;
    if (!title || !isValidDateOnly(expectedDate)) {
      setError("Completá qué esperás y elegí una fecha válida.");
      return;
    }
    if (quantity !== null && (!Number.isSafeInteger(quantity) || quantity < 1)) {
      setError("Ingresá una cantidad entera mayor que cero o dejá el campo vacío.");
      return;
    }
    onSave({ title, expectedDate, quantity, source: String(data.get("source") ?? ""), notes: String(data.get("notes") ?? ""),
      reminder: reminderForDates(reminder, { date: expectedDate }) });
  }

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
      className={`${ui.dialog} m-auto w-[calc(100%-2rem)] max-w-xl border shadow-2xl backdrop:bg-[#050812]/75`}>
      <header className="flex items-center justify-between gap-3 border-b border-(--workspace-border) p-4 sm:px-5">
        <h2 id={titleId} className={ui.panelTitle}>{expectation ? "Editar espera" : "Nueva espera"}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className={`${ui.button} ${ui.iconButton} shrink-0`}>×</button>
      </header>
      <form onSubmit={submit} onChange={() => { if (error) setError(""); }} className="grid gap-4 p-4 sm:p-5">
        <label className={ui.label}>Qué esperás
          <input ref={firstFieldRef} name="title" defaultValue={expectation?.title} placeholder="Ej. Entrega del informe" className={fieldClass} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className={ui.label}>Fecha esperada
            <input type="date" value={expectedDate} onChange={(event) => setExpectedDate(event.target.value)} className={fieldClass} required />
          </label>
          <label className={ui.label}>Cantidad
            <input inputMode="numeric" name="quantity" defaultValue={expectation?.quantity ?? ""} placeholder="Opcional" className={fieldClass} />
          </label>
        </div>
        <label className={ui.label}>Origen
          <input name="source" defaultValue={expectation?.source} placeholder="Ej. Equipo de investigación" className={fieldClass} />
        </label>
        <label className={ui.label}>Notas
          <textarea name="notes" defaultValue={expectation?.notes} rows={2} className={`${fieldClass} resize-y py-2`} />
        </label>
        {!expectation || expectation.status === "pending" ? <ItemReminderField kind="expectation" value={reminder} dates={{ date: expectedDate }} onChange={setReminder} /> : null}
        {error ? <p role="alert" className="text-sm text-[#ffb5a9]">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2 border-t border-(--workspace-border) pt-4">
          <button type="button" onClick={onClose} className={ui.button}>Cancelar</button>
          <button type="submit" className={primaryClass}>Guardar espera</button>
        </div>
      </form>
    </dialog>
  );
}
