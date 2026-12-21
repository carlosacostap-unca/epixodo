import { lessons, type Turn } from "./course";
import { historyLimit, validAttempt, type Attempt } from "./coach";
import { validSchedule, type Schedule } from "./review";

export type Results = (boolean | null)[];
export type Progress = {
  selected: string;
  results: Record<string, Results>;
  attempts: Attempt[];
  reviews: Schedule;
};

export function storageKey(owner: string) {
  return "epixodo:english:v1:" + owner;
}

export function readProgress(raw: string | null): Progress {
  let saved;
  try {
    saved = raw && JSON.parse(raw);
  } catch {
    saved = null;
  }
  const selected = lessons.find(lesson => lesson.id === saved?.selected) ?? lessons[0];
  const results: Record<string, Results> = {};
  for (const lesson of lessons) {
    const previous = saved?.results?.[lesson.id];
    results[lesson.id] = lesson.turns.map((_, index) =>
      Array.isArray(previous) && typeof previous[index] === "boolean" ? previous[index] : null
    );
  }
  const attempts = Array.isArray(saved?.attempts) ? saved.attempts.filter(validAttempt).slice(-historyLimit) : [];
  return { selected: selected.id, results, attempts, reviews: validSchedule(saved?.reviews) ? saved.reviews : {} };
}

export function correct(turn: Turn, value: string) {
  if ("options" in turn) return value === turn.answer;
  return value.trim().toLowerCase() === turn.gap.toLowerCase();
}

export function retry(results: Results, missedOnly: boolean): Results {
  return results.map(value => missedOnly && value === true ? true : null);
}

export function nextLesson(progress: Progress) {
  const index = lessons.findIndex(lesson => lesson.id === progress.selected);
  const order = [...lessons.slice(index + 1), ...lessons.slice(0, index)];
  return order.find(lesson => progress.results[lesson.id].includes(null))
    ?? order.find(lesson => progress.results[lesson.id].includes(false));
}
