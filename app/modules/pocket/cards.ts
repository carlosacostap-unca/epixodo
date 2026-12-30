import { getTodayDateOnly, getTodayTaskGroup, sortedSubjectEvents, sortedTasks, type SubjectEvent, type Task } from "../../lib/tasks";
import { eventReminderDates, isDueItemReminder, itemReminderHref, reminderSchedule, taskReminderDates } from "../../lib/item-reminders";

export type PocketCard = {
  key: string;
  label: string;
  title: string;
  done: boolean;
  alert?: boolean;
} & ({ task: Task } | { href: string });

const clock = new Intl.DateTimeFormat("es-AR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function pocketCards(tasks: Task[], events: SubjectEvent[], practice: PocketCard[], now: number, all: boolean) {
  const today = getTodayDateOnly(new Date(now));
  const cards: PocketCard[] = [];
  for (const task of sortedTasks(tasks)) {
    const done = task.status === "completed";
    const completedToday = done && task.completedAt && getTodayDateOnly(new Date(task.completedAt)) === today;
    const group = getTodayTaskGroup(task, today);
    const reminder = !done && task.reminder ? reminderSchedule(task.reminder, taskReminderDates(task)) : null;
    const reminderToday = reminder && getTodayDateOnly(new Date(reminder.scheduledAt)) === today;
    if (!all && !group && !completedToday && !reminderToday) continue;
    const date = task.hacerEl || task.venceEl;
    const label = done ? "Completada" : reminderToday ? "Aviso · " + clock.format(reminder.scheduledAt)
      : task.venceEl && task.venceEl < today ? "Vencida" : group === "previous" ? "Pendiente anterior"
      : task.venceEl === today ? "Vence hoy" : group === "today" ? "Hoy"
      : date ? date.split("-").reverse().join("/") : "Sin fecha";
    cards.push({ key: "task:" + task.id, title: task.title, label, task, done,
      alert: !!reminder && isDueItemReminder(reminder, now) });
  }
  for (const event of sortedSubjectEvents(events)) {
    const reminder = reminderSchedule(event.reminder, eventReminderDates(event));
    const alert = !!reminder && isDueItemReminder(reminder, now);
    if (event.date !== today && !alert) continue;
    const time = event.startTime ? " · " + event.startTime : "";
    cards.push({ key: "event:" + event.id, title: event.description,
      label: (event.date === today ? "Hoy" : event.date.slice(5).split("-").reverse().join("/")) + time,
      href: itemReminderHref("event", event.id), done: false, alert });
  }
  cards.push(...practice);
  // Keep the current task selected in the UI even when completing it changes this order.
  return cards.sort((a, b) => Number(!!b.alert) - Number(!!a.alert) || Number(a.done) - Number(b.done));
}

export function practiceCards(bass?: { started: boolean; today: number; goal: number },
  english?: { started: boolean; seconds: number; due: number }) {
  const cards: PocketCard[] = [];
  if (bass?.started) {
    const done = bass.today >= bass.goal;
    cards.push({ key: "bass", label: `Bajo · ${Math.floor(bass.today / 60)}/${bass.goal / 60} min`,
      title: done ? "¡Meta de bajo cumplida!" : "Practicar bajo", done, href: "/bajo" });
  }
  if (english?.started) {
    const done = english.seconds >= 15 * 60;
    cards.push({ key: "english", label: `Inglés · ${Math.floor(english.seconds / 60)}/15 min`,
      title: done ? "¡Meta de inglés cumplida!" : english.due ? "Repasar inglés" : "Practicar inglés",
      done, href: english.due ? "/ingles?vista=repaso" : "/ingles" });
  }
  return cards;
}
