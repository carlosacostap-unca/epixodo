import type { Scene } from "./scenes";

export const skills = ["pronunciation", "intonation", "grammar", "vocabulary", "fluency"] as const;
export type Skill = typeof skills[number];
export const labels: Record<Skill, string> = {
  pronunciation: "Pronunciación", intonation: "Entonación", grammar: "Gramática",
  vocabulary: "Vocabulario", fluency: "Fluidez",
};

export type TranscriptLine = { speaker: "student" | "teacher"; text: string; stage?: number };
export type CallDraft = { call_key: string; lesson: string; practice_date: string; lines: TranscriptLine[] };
export type Note = {
  skill: Skill; original: string; target: string; tip: string; meaning: string;
  scene: Scene; due: string; step: number;
};
export type Call = Omit<CallDraft, "lines"> & {
  created: string;
  summary: { strength: string; next: string; positives: Skill[]; notes: Note[];
    spokenResults?: { stage: number; passed: boolean }[] };
};
export type PersonalCard = { call: Call; index: number; note: Note };

export function personalCards(calls: Call[], date: string) {
  return calls.flatMap(call => call.summary.notes.map((note, index) => ({ call, index, note })))
    .filter(card => card.note.due <= date)
    .sort((a, b) => a.note.due.localeCompare(b.note.due) || a.note.step - b.note.step);
}

export function skillProfile(calls: Call[]) {
  const recent = calls.slice(0, 8);
  return skills.map(skill => {
    let supported = 0, improving = 0;
    for (const call of recent) {
      const notes = call.summary.notes.filter(note => note.skill === skill);
      // A long intensive call contributes at most one observation per skill.
      if (notes.some(note => note.step < 2)) supported++;
      else if (call.summary.positives.includes(skill) || notes.length) improving++;
    }
    return { skill, supported, improving };
  });
}

export function focusNotes(calls: Call[]) {
  const profile = skillProfile(calls);
  return profile.filter(item => item.supported)
    .sort((a, b) => b.supported - a.supported)
    .map(item => calls.flatMap(call => call.summary.notes).find(note => note.skill === item.skill && note.step < 2)!)
    .slice(0, 2);
}
