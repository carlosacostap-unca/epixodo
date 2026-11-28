"use client";

import ui from "../../components/workspace-screen.module.css";
import { getTodayDateOnly, isValidDateOnly } from "../../lib/tasks";
import styles from "./agenda.module.css";

function dateObject(date: string) {
  return new Date(`${date}T12:00:00`);
}

function shiftDate(date: string, offset: number) {
  const day = dateObject(date);
  day.setDate(day.getDate() + offset);
  return getTodayDateOnly(day);
}

export function formatAgendaDate(date: string, options: Intl.DateTimeFormatOptions) {
  return dateObject(date).toLocaleDateString("es-AR", options);
}

const dayLabel = { weekday: "long", day: "numeric", month: "long" } as const;

export default function AgendaDatePicker({ date, today, onSelect, dayStatus, selectMonday }: {
  date: string;
  today: string;
  onSelect: (date: string) => void;
  dayStatus: (date: string) => "pending" | "complete" | undefined;
  selectMonday: boolean;
}) {
  const monday = shiftDate(date, -((dateObject(date).getDay() + 6) % 7));
  const previousOrNext = selectMonday ? monday : date;

  return (
    <section aria-label="Elegir día" className={`${ui.panel} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-5">
        <div className="min-w-0">
          <h2 className={`${ui.panelTitle} first-letter:uppercase`}><time dateTime={date}>{formatAgendaDate(date, dayLabel)}</time></h2>
          {date === today ? <p className="mt-1 text-xs font-medium text-(--accent)">Hoy</p> : null}
        </div>
        <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <label className={`${ui.label} min-w-0 flex-1 sm:flex-none`}>
            Elegir fecha
            <input type="date" value={date} onChange={(event) => {
              if (isValidDateOnly(event.target.value)) onSelect(event.target.value);
            }} className={`${ui.control} w-full px-3`} />
          </label>
          <button type="button" onClick={() => onSelect(today)} className={ui.button}>Volver a hoy</button>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-y border-(--workspace-border) bg-(--workspace-inset) px-3 py-1.5 sm:px-5">
        <button type="button" aria-label="Semana anterior" onClick={() => onSelect(shiftDate(previousOrNext, -7))} className={`${ui.button} ${ui.iconButton}`}>←</button>
        <p className="text-center text-sm font-medium text-(--workspace-muted)">
          {formatAgendaDate(monday, { day: "numeric", month: "short" })} — {formatAgendaDate(shiftDate(monday, 6), { day: "numeric", month: "short", year: "numeric" })}
        </p>
        <button type="button" aria-label="Semana siguiente" onClick={() => onSelect(shiftDate(previousOrNext, 7))} className={`${ui.button} ${ui.iconButton}`}>→</button>
      </div>
      <div role="group" aria-label="Días de la semana" className="grid grid-cols-7 gap-px bg-(--workspace-border)">
        {Array.from({ length: 7 }, (_, index) => {
          const day = shiftDate(monday, index);
          const status = dayStatus(day);
          const statusLabel = status === "complete" ? ", actividades completadas" : status === "pending" ? ", con actividades" : "";
          return (
            <button key={day} type="button" className={styles.day} aria-pressed={day === date} aria-current={day === today ? "date" : undefined}
              aria-label={formatAgendaDate(day, { ...dayLabel, year: "numeric" }) + statusLabel} onClick={() => onSelect(day)}>
              <span className="text-xs font-medium capitalize text-(--workspace-muted)">{formatAgendaDate(day, { weekday: "short" }).replace(".", "")}</span>
              <span className={`grid size-6 place-items-center rounded-md font-mono text-sm font-semibold tabular-nums ${day === today ? "bg-(--accent) text-(--workspace-canvas)" : ""}`}>{Number(day.slice(-2))}</span>
              <span aria-hidden="true" className={`size-1.5 rounded-full ${status === "complete" ? "bg-(--success)" : status === "pending" ? "bg-(--accent)" : ""}`} />
            </button>
          );
        })}
      </div>
    </section>
  );
}
