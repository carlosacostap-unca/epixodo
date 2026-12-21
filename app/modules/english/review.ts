import { isValidDateOnly } from "../../lib/tasks";
import { lessons, type Lesson } from "./course";
import type { Progress } from "./progress";

const intervals = [0, 1, 3, 7, 14, 30];
export type Schedule = Record<string, { due: string; step: number }>;
export type Card = { key: string; lesson: Lesson; index: number };
export const cards: Card[] = lessons.flatMap(lesson =>
  lesson.turns.map((_, index) => ({ key: lesson.id + "-" + index, lesson, index })));

export function validSchedule(input: unknown): input is Schedule {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  return Object.entries(input).every(([key, item]) =>
    cards.some(card => card.key === key) && item && Object.keys(item).length === 2 &&
    isValidDateOnly(item.due) && Number.isInteger(item.step) && item.step >= 0 && item.step < intervals.length);
}

export function reviewDate(date: string, step: number) {
  const next = new Date(date + "T00:00:00Z");
  next.setUTCDate(next.getUTCDate() + intervals[step]);
  return next.toISOString().slice(0, 10);
}

function schedule(progress: Progress, key: string, date: string, step: number): Progress {
  const due = reviewDate(date, step);
  return { ...progress, reviews: { ...progress.reviews, [key]: { due, step } } };
}

// A correct guided answer introduces a phrase, but only unaided recall can extend its interval.
export function introduce(progress: Progress, turn: number, success: boolean, date: string): Progress {
  const key = progress.selected + "-" + turn;
  if (success && progress.reviews[key]) return progress;
  return schedule(progress, key, date, success ? 1 : 0);
}

export function dueCards(progress: Progress, date: string) {
  return cards.filter(({ key, lesson, index }) => {
    const entry = progress.reviews[key];
    // Results saved before spaced review have no due date yet.
    return entry ? entry.due <= date : progress.results[lesson.id][index] !== null;
  }).sort((a, b) => {
    const left = progress.reviews[a.key];
    const right = progress.reviews[b.key];
    const priority = (card: Card, step?: number) => step === 0 ||
      (step === undefined && progress.results[card.lesson.id][card.index] === false) ? 0 : 1;
    return priority(a, left?.step) - priority(b, right?.step) || (left?.due ?? date).localeCompare(right?.due ?? date);
  });
}

export function recall(progress: Progress, key: string, date: string, remembered: boolean) {
  if (!dueCards(progress, date).some(card => card.key === key)) return progress;
  const step = Math.max(1, progress.reviews[key]?.step ?? 1);
  return schedule(progress, key, date, remembered ? Math.min(step + 1, intervals.length - 1) : 1);
}
