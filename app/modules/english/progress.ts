import { lessons, type Turn } from "./course";
import { grammarKeys } from "./grammar";
import { blocks, checkpointKeys } from "./syllabus";
import { validExam, type ExamResult } from "./exam";
import { historyLimit, validAttempt, type Attempt } from "./coach";
import { validSchedule, type Schedule } from "./review";
import { isValidDateOnly } from "../../lib/tasks";

export type GuidedResults = {
  date: string; listening: boolean[]; phrase: number; oral: number; clear: number; quiz: boolean | null;
};

export function validGuide(value: unknown): value is GuidedResults {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 6) return false;
  const { date, listening, phrase, oral, clear, quiz } = value as GuidedResults;
  return isValidDateOnly(date) && Array.isArray(listening) && listening.length <= 3 &&
    listening.every(answer => typeof answer === "boolean") && Number.isInteger(phrase) && phrase >= 0 && phrase < 3 &&
    Number.isInteger(oral) && oral >= 0 && oral <= 10000 && Number.isInteger(clear) && clear >= 0 && clear <= oral &&
    (quiz === null || typeof quiz === "boolean");
}

export type Results = (boolean | null)[];
const studyKeys = new Set([
  ...grammarKeys,
  ...lessons.flatMap(lesson => [lesson.id + "-grammar", lesson.id + "-usage"]),
  ...blocks.flatMap(block => checkpointKeys(block.id)),
]);
export function validStudy(value: unknown): value is string[] {
  return Array.isArray(value) && value.length <= studyKeys.size &&
    new Set(value).size === value.length && value.every(key => studyKeys.has(key));
}

export type Progress = {
  exam?: ExamResult;
  studied?: string[];
  selected: string;
  results: Record<string, Results>;
  attempts: Attempt[];
  reviews: Schedule;
  guided?: GuidedResults;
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
  return { selected: selected.id, results, attempts, reviews: validSchedule(saved?.reviews) ? saved.reviews : {},
    ...(validStudy(saved?.studied) && { studied: saved.studied }),
    ...(validExam(saved?.exam) && { exam: saved.exam }),
    ...(validGuide(saved?.guided) && { guided: saved.guided }) };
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
