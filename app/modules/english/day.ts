import { readProgress, type Progress } from "./progress";
import { historyLimit } from "./coach";

export const goal = 15 * 60;
export const stages = [
  { title: "Escucha", end: 120 },
  { title: "Pronunciación", end: 300 },
  { title: "Conversación", end: 720 },
  { title: "Repaso", end: 840 },
  { title: "Evaluación", end: goal },
];

export function stageAt(seconds: number) {
  return stages.filter(stage => stage.end <= seconds).length;
}
export type Day = {
  practice_date: string;
  active_seconds: number;
  voice_turns: number;
  progress: Progress;
  revision: string;
};
export type History = Pick<Day, "practice_date" | "active_seconds" | "voice_turns">[];
export type Report = { day: Day; history: History; started: boolean };

export function newDay(date: string, progress = readProgress(null)): Day {
  return { practice_date: date, active_seconds: 0, voice_turns: 0, progress, revision: "" };
}

export function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, "0")).join(":");
}

export function phase(seconds: number) {
  const stage = stages[stageAt(seconds)];
  return stage ? stage.title + " · quedan " + clock(stage.end - seconds) : "Meta cumplida";
}

// Replay only local edits over another device's latest checkpoint.
export function reconcile(base: Day, local: Day, remote: Day): Day {
  if (remote.revision === local.revision) return remote;
  const progress = { ...remote.progress, results: { ...remote.progress.results } };
  if (local.progress.exam && local.progress.exam.at > (remote.progress.exam?.at ?? 0)) {
    progress.exam = local.progress.exam;
  }
  if (local.progress.studied) {
    progress.studied = [...new Set([...(remote.progress.studied ?? []), ...local.progress.studied])];
  }
  const mine = local.progress.guided;
  const other = remote.progress.guided;
  if (mine?.date === local.practice_date) {
    progress.guided = other?.date !== mine.date ? mine : {
      ...mine,
      listening: other.listening.length > mine.listening.length ? other.listening : mine.listening,
      quiz: other.quiz ?? mine.quiz,
      oral: Math.max(mine.oral, other.oral), clear: Math.max(mine.clear, other.clear),
      phrase: mine.phrase === base.progress.guided?.phrase ? other.phrase : mine.phrase,
    };
  }
  progress.reviews = { ...remote.progress.reviews };
  for (const [key, entry] of Object.entries(local.progress.reviews)) {
    const before = base.progress.reviews[key];
    const other = remote.progress.reviews[key];
    if (entry.due === before?.due && entry.step === before?.step) continue;
    // Two devices reviewed the same phrase. Keep the earlier reminder.
    if (other && (other.due !== before?.due || other.step !== before?.step) && other.due <= entry.due) continue;
    progress.reviews[key] = entry;
  }
  const known = new Set([...base.progress.attempts, ...remote.progress.attempts].map(item => item.id));
  progress.attempts = [...remote.progress.attempts, ...local.progress.attempts.filter(item => !known.has(item.id))].slice(-historyLimit);
  if (base.progress.selected !== local.progress.selected) progress.selected = local.progress.selected;
  for (const [id, answers] of Object.entries(local.progress.results)) {
    progress.results[id] = answers.map((value, i) =>
      value === base.progress.results[id][i] ? remote.progress.results[id][i] : value);
  }
  return {
    ...remote, progress, revision: crypto.randomUUID(),
    active_seconds: Math.min(goal, remote.active_seconds + local.active_seconds - base.active_seconds),
    voice_turns: Math.min(10000, remote.voice_turns + local.voice_turns - base.voice_turns),
  };
}
