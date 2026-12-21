import { blocks, catalogue, goal, lessons } from "./course";
import type { PracticeReport } from "./evaluation";

export const results = { pending: "Sin evaluar", review: "Necesito repasar", learned: "Lo logré" };
export type Practice = {
  session_key: string;
  practice_date: string;
  lesson_id: string;
  lesson_version: number;
  active_seconds: number;
  tempo_bpm: number;
  assessment: keyof typeof results;
  notes: string;
  practice_report?: PracticeReport | null;
};
export type ProgressEntry = Pick<Practice, "practice_date" | "lesson_id" | "active_seconds" | "assessment">;
export type HistoryPage = { items: Practice[]; totalPages: number };

export function position(seconds: number) {
  let end = 0;
  for (const [index, block] of blocks.entries()) {
    end += block.seconds;
    if (seconds < end) return { index, remaining: end - seconds };
  }
  return { index: blocks.length, remaining: 0 };
}

export function clock(seconds: number) {
  return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
}

export function progress(entries: ProgressEntry[], date: string) {
  const learned = new Set<string>();
  const offsets: Record<string, number> = {};
  let total = 0, today = 0;
  for (const item of entries) {
    if (item.assessment === "learned" && catalogue.has(item.lesson_id)) learned.add(item.lesson_id);
    total += item.active_seconds;
    if (item.practice_date === date) {
      today += item.active_seconds;
      offsets[item.lesson_id] = ((offsets[item.lesson_id] ?? 0) + item.active_seconds) % goal;
    }
  }
  // Entries are ordered by creation time, newest first.
  const latest = entries[0];
  const review = latest?.assessment === "review" ? lessons.find(l => l.id === latest.lesson_id) : undefined;
  const next = learned.size === lessons.length ? undefined : review ?? lessons.find(l => !learned.has(l.id));
  return { date, total, today, offsets, learned: [...learned], next: next?.id, recommendation: next?.title ?? "Práctica libre" };
}
export type Progress = ReturnType<typeof progress>;

const notes = ["Do C", "Do♯ C♯", "Re D", "Re♯ D♯", "Mi E", "Fa F", "Fa♯ F♯", "Sol G", "Sol♯ G♯", "La A", "La♯ A♯", "Si B"];
export function pitch(string: number, fret: number) {
  return noteAt(28 + (4 - string) * 5 + fret);
}
export function noteAt(midi: number) {
  const octave = Math.floor(midi / 12) - 1;
  const [name, letter] = notes[midi % 12].split(" ");
  return { label: name + octave + " (" + letter + octave + ")", name, letter, hz: 440 * 2 ** ((midi - 69) / 12) };
}
