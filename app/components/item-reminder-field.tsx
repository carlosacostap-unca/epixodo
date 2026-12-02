"use client";

import { reminderSchedule, type ItemReminder, type ReminderDates, type ReminderItemKind } from "../lib/item-reminders";
import ui from "./workspace-screen.module.css";

const datesLabels = { planned: "Hacer el", due: "Vence el", start: "Inicio del evento" };
const dateLabels = { task: "Fecha", event: "Fecha del calendario", payment: "Fecha de vencimiento", expectation: "Fecha esperada" };
const anchors = ["planned", "due", "start", "date"] as const;
const deadlineOffsets = [[0, "Ese día"], [-1, "1 día antes"], [-3, "3 días antes"], [-7, "1 semana antes"]] as const;
const followUpOffsets = [[0, "Ese día"], [1, "1 día después"], [3, "3 días después"]] as const;
const eventOffsets = [[15, "15 minutos antes"], [60, "1 hora antes"], [1440, "El día anterior"]] as const;
const fieldClass = `${ui.control} w-full px-3`;

export function ItemReminderTime({ value, dates }: { value?: ItemReminder | null; dates: ReminderDates }) {
  const schedule = reminderSchedule(value, dates);
  if (!value || !schedule) return null;
  const instant = new Date(schedule.scheduledAt);
  const label = new Intl.DateTimeFormat("es-AR", {
    timeZone: value.timeZone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(instant);
  return <time dateTime={instant.toISOString()} className="font-mono text-xs tabular-nums text-(--accent)">{label}</time>;
}

export default function ItemReminderField({ kind, value, dates, onChange }: {
  kind: ReminderItemKind;
  value?: ItemReminder | null;
  dates: ReminderDates;
  onChange: (reminder: ItemReminder | null) => void;
}) {
  const available = anchors.filter((anchor) => dates[anchor] && (anchor !== "start" || dates.startTime));
  const current = value && available.includes(value.anchor) ? value : null;
  const schedule = reminderSchedule(current, dates);

  function pickAnchor(anchor: ItemReminder["anchor"] | "") {
    if (!anchor) { onChange(null); return; }
    const timeZone = value?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (anchor === "start") onChange({ anchor, timeZone, minutesBefore: 15 });
    else onChange({ anchor, timeZone, daysOffset: kind === "payment" ? -3 : anchor === "due" ? -1 : 0, time: "09:00" });
  }

  return (
    <div className={`grid min-w-0 gap-3 rounded-lg border px-3 py-3 ${current ? "border-(--workspace-control-border) border-l-2 border-l-(--accent) bg-(--workspace-inset)" : "border-(--workspace-border)"}`}>
      <label className={ui.label}>Recordarme
        <select value={current?.anchor ?? ""} onChange={(event) => pickAnchor(event.target.value as ItemReminder["anchor"] | "")} disabled={!available.length} className={fieldClass}>
          <option value="">{available.length ? "Sin recordatorio" : "Elegí una fecha y un horario si corresponde"}</option>
          {available.map((anchor) => <option key={anchor} value={anchor}>{anchor === "date" ? dateLabels[kind] : datesLabels[anchor]}</option>)}
        </select>
      </label>
      {current?.anchor === "start" ? (
        <label className={ui.label}>Anticipación
          <select value={current.minutesBefore} className={fieldClass} onChange={(event) => onChange({ ...current, minutesBefore: Number(event.target.value) as typeof current.minutesBefore })}>
            {eventOffsets.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      ) : current ? (
        <div className={`grid gap-3 ${current.anchor === "planned" ? "" : "min-[450px]:grid-cols-2"}`}>
          {current.anchor !== "planned" ? <label className={ui.label}>Día del aviso
            <select value={current.daysOffset} className={fieldClass} onChange={(event) => onChange({ ...current, daysOffset: Number(event.target.value) })}>
              {(kind === "expectation" ? followUpOffsets : deadlineOffsets).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label> : null}
          <label className={ui.label}>Hora del aviso
            <input type="time" required value={current.time} onChange={(event) => onChange({ ...current, time: event.target.value })} className={fieldClass} />
          </label>
        </div>
      ) : null}
      {schedule ? <p aria-live="polite" className="text-xs text-(--workspace-muted)">Aviso programado para <ItemReminderTime value={current} dates={dates} /></p> : null}
    </div>
  );
}
