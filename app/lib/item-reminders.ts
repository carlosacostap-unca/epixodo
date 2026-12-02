export type ItemReminder =
  | { anchor: "start"; minutesBefore: 15 | 60 | 1440; timeZone: string }
  | { anchor: "planned" | "due" | "date"; daysOffset: number; time: string; timeZone: string };

export type ReminderDates = Partial<Record<ItemReminder["anchor"], string | null>> & { startTime?: string | null };
export type ReminderItemKind = "task" | "event" | "payment" | "expectation";
export type DueItemReminder = { kind: ReminderItemKind; itemId: string; title: string; scheduledAt: number; endsAt: number | null };

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const dayMs = 86_400_000;
export const reminderGraceMs = 60 * 60_000;

export function parseReminderZone(value: unknown) {
  if (typeof value !== "string" || !/^[A-Za-z][A-Za-z0-9_+/-]{0,79}$/.test(value)) return null;
  try {
    return new Intl.DateTimeFormat("es-AR", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

export function parseItemReminder(value: unknown): ItemReminder | null {
  if (!value || typeof value !== "object") return null;
  const reminder = value as Record<string, unknown>;
  const { anchor, minutesBefore, daysOffset, time } = reminder;
  const timeZone = parseReminderZone(reminder.timeZone);
  if (!timeZone) return null;

  if (anchor === "start") {
    if (minutesBefore !== 15 && minutesBefore !== 60 && minutesBefore !== 1440) return null;
    return { anchor, minutesBefore, timeZone };
  }
  if (anchor !== "planned" && anchor !== "due" && anchor !== "date") return null;
  if (typeof daysOffset !== "number" || !Number.isInteger(daysOffset) || daysOffset < -30 || daysOffset > 30) return null;
  if (typeof time !== "string" || !timePattern.test(time)) return null;
  return { anchor, daysOffset, time, timeZone };
}

export function itemReminderProperty(value: unknown) {
  const reminder = parseItemReminder(value);
  return reminder ? { reminder } : {};
}

function localInstant(day: number, time: string, timeZone: string) {
  const [hour, minute] = time.split(":").map(Number);
  const wall = day + (hour * 60 + minute) * 60_000;
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });
  const wallTime = (epoch: number) => {
    const parts = Object.fromEntries(format.formatToParts(epoch).map(({ type, value }) => [type, value]));
    return Date.parse(`${parts.year.padStart(4, "0")}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:00Z`);
  };
  // Both offsets let the reminder use the earlier occurrence in a repeated hour and roll forward across a skipped hour.
  const candidates = [-dayMs, dayMs].map((offset) => {
    const sample = wall + offset;
    const instant = wall - (wallTime(sample) - sample);
    return { instant, local: wallTime(instant) };
  });
  candidates.sort((a, b) => a.local - b.local || a.instant - b.instant);
  return candidates.find(({ local }) => local >= wall)?.instant ?? NaN;
}

export function reminderSchedule(reminder: ItemReminder | null | undefined, dates: ReminderDates) {
  if (!reminder) return null;
  const date = dates[reminder.anchor];
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(day) || new Date(day).toISOString().slice(0, 10) !== date) return null;

  if (reminder.anchor === "start") {
    if (!dates.startTime || !timePattern.test(dates.startTime)) return null;
    const endsAt = localInstant(day, dates.startTime, reminder.timeZone);
    const scheduledAt = reminder.minutesBefore === 1440
      ? localInstant(day - dayMs, dates.startTime, reminder.timeZone)
      : endsAt - reminder.minutesBefore * 60_000;
    return Number.isFinite(scheduledAt) && Number.isFinite(endsAt) ? { scheduledAt, endsAt } : null;
  }

  if (!timePattern.test(reminder.time)) return null;
  const scheduledAt = localInstant(day + reminder.daysOffset * dayMs, reminder.time, reminder.timeZone);
  return Number.isFinite(scheduledAt) ? { scheduledAt, endsAt: null } : null;
}

export function reminderForDates(reminder: ItemReminder | null | undefined, dates: ReminderDates) {
  return reminder && reminderSchedule(reminder, dates) ? reminder : null;
}

export function taskReminderDates(task: { hacerEl?: string | null; venceEl?: string | null }): ReminderDates {
  return { planned: task.hacerEl, due: task.venceEl };
}

export function eventReminderDates(event: { kind: string; date: string; startTime?: string | null }): ReminderDates {
  return event.kind === "event" ? { start: event.date, startTime: event.startTime } : { date: event.date };
}

export function itemReminderHref(kind: ReminderItemKind, id: string) {
  switch (kind) {
    case "task": return `/planificacion?${new URLSearchParams({ vista: "proximas", tarea: id })}`;
    case "event": return `/planificacion?${new URLSearchParams({ vista: "calendario", evento: id })}`;
    case "payment": return `/finanzas?${new URLSearchParams({ pago: id })}`;
    case "expectation": return `/esperas?${new URLSearchParams({ espera: id })}`;
  }
}

export function reminderSignInHref(kind: ReminderItemKind, id: string | undefined) {
  return id ? `/?${new URLSearchParams({ recordatorio: kind, elemento: id })}` : "/";
}

export function reminderReturnHref(kind: unknown, id: unknown) {
  if (typeof id !== "string" || !id || id.length > 160) return undefined;
  if (kind === "task" || kind === "event" || kind === "payment" || kind === "expectation") return itemReminderHref(kind, id);
}

export function isDueItemReminder(reminder: Pick<DueItemReminder, "scheduledAt" | "endsAt">, now: number) {
  return reminder.scheduledAt <= now && reminder.scheduledAt > now - reminderGraceMs &&
    (reminder.endsAt === null || reminder.endsAt > now);
}
