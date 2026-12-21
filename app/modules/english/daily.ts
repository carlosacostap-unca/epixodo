import { focus, recommend, type Level } from "./coach";
import { lessons } from "./course";
import { focusNotes, labels, personalCards, type Call } from "./memory";
import type { Progress } from "./progress";
import { dueCards } from "./review";
import { sceneFor, type Scene } from "./scenes";

type Phrase = { answer: string; meaning: string; note: string };
export const phraseKey = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
export type DailyPlan = {
  date: string; lesson: string; level: Level; ai: boolean;
  listen: number[]; phrases: Phrase[]; reason: string; goal: string;
  warmup: string; speaking: string; scene: Scene; review: string;
  quiz: { prompt: string; right: string; wrong: string[]; tip: string };
};

export function dailyBase(date: string, progress: Progress, calls: Call[]): DailyPlan {
  const recent = calls.slice(0, 8);
  const coach = recommend(progress, recent);
  const personal = personalCards(calls, date);
  const pending = dueCards(progress, date);
  const failed = pending.find(card => progress.results[card.lesson.id][card.index] === false);
  const oral = progress.attempts.slice().reverse().find(attempt => attempt.turn >= 0 && Object.hasOwn(focus, attempt.result));
  const hard = oral && oral.result !== "clear" ? oral : undefined;
  const priority = focusNotes(recent)[0] ?? personal[0]?.note;
  const source = priority && calls.find(call => call.summary.notes.includes(priority));
  const unfinished = lessons.filter(lesson => progress.results[lesson.id].includes(null));
  const targetId = source?.lesson ?? hard?.lesson ?? failed?.lesson.id;
  const rotation = Math.floor(Date.parse(date) / 86400000);
  const lesson = lessons.find(item => item.id === targetId)
    ?? unfinished.find(item => item.id === progress.selected) ?? unfinished[0]
    ?? pending[0]?.lesson ?? lessons[rotation % lessons.length];
  const results = progress.results[lesson.id];
  const indices = lesson.turns.map((_, i) => i);
  const inLesson = pending.filter(item => item.lesson === lesson).map(item => item.index);
  const listen = [...new Set([
    ...(hard?.lesson === lesson.id ? [hard.turn] : []),
    ...indices.filter(i => results[i] === false), ...indices.filter(i => results[i] === null),
    ...inLesson, ...indices,
  ])].slice(0, 3);
  const phrases: Phrase[] = priority
    ? [{ answer: priority.target, meaning: priority.meaning, note: priority.tip }] : [];
  for (const i of listen) {
    const { answer, meaning, note } = lesson.turns[i];
    if (!phrases.some(item => phraseKey(item.answer) === phraseKey(answer))) phrases.push({ answer, meaning, note });
  }
  const first = lesson.turns[listen[0]];
  const reason = priority ? "Retomamos " + labels[priority.skill].toLowerCase() + " de tu llamada del " +
    source!.practice_date.split("-").reverse().join("/") + "."
    : hard ? "Volvemos a practicar una frase que te costó pronunciar."
    : failed ? "Retomamos una respuesta que te costó en los ejercicios."
    : coach.drill?.advice ?? (pending.length ? "Hay frases que ya te toca recordar." : "Vamos a practicar una situación cotidiana a tu ritmo.");
  return {
    date, lesson: lesson.id, level: coach.level, ai: false, reason, listen, phrases: phrases.slice(0, 3),
    goal: lesson.title, scene: priority?.scene ?? sceneFor(lesson, listen[0]),
    warmup: "Escuchá la pregunta y respondé antes de mirar el texto.",
    speaking: coach.drill?.advice ?? "Repetí cada frase despacio y después a velocidad natural.",
    review: "Intentá recordar la frase completa antes de mirar el ejemplo.",
    quiz: { prompt: "¿Cómo dirías «" + first.meaning + "»?", right: first.answer,
      wrong: listen.slice(1).map(i => lesson.turns[i].answer), tip: first.note },
  };
}
