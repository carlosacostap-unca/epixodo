import { lessons } from "./course";
import type { Progress } from "./progress";
import { labels, skillProfile, type Call } from "./memory";

export const levels = ["Con apoyo", "Cotidiano", "Desafío"] as const;
export type Level = 0 | 1 | 2;
export const rates = [0.8, 0.92, 1.04] as const;
export const goals = [
  "Preguntas cortas y voz pausada.",
  "Una pregunta cotidiana y una pista si la necesitás.",
  "Preguntas breves sin opciones y escucha sin texto.",
];
export const focus = {
  clear: "Pronunciación clara",
  sound: "Sonidos",
  stress: "Acento de las palabras",
  rhythm: "Ritmo y pausas",
  intonation: "Entonación",
};
const advice = {
  sound: "Escuchá despacio la palabra sugerida, repetila y volvé a decir la frase completa.",
  stress: "Marcá la sílaba que más se escucha en el modelo y repetí la frase.",
  rhythm: "Imitá las pausas del modelo y después repetí la frase de corrido.",
  intonation: "Escuchá dónde sube y baja la voz. Tarareá esa melodía y después decí la frase.",
};
export type Outcome = keyof typeof focus;
export type Assessment = { outcome: Outcome | "uncertain"; feedback: string; phrase: string };
export type Attempt = {
  id: string; lesson: string; turn: number;
  result: Outcome | "right" | "miss";
};
export const historyLimit = 16;

export function validAttempt(value: unknown): value is Attempt {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 4) return false;
  const { id, lesson, turn, result } = value as Attempt;
  const item = lessons.find(entry => entry.id === lesson);
  if (!item || typeof id !== "string" || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) ||
      !Number.isInteger(turn) || turn >= item.turns.length || typeof result !== "string") return false;
  return result === "right" || result === "miss" ? turn >= 0 : Object.hasOwn(focus, result) && turn >= -1;
}

export function addAttempt(progress: Progress, turn: number, result: Attempt["result"]): Progress {
  const attempt = { id: crypto.randomUUID(), turn, result, lesson: progress.selected };
  return { ...progress, attempts: [...progress.attempts, attempt].slice(-historyLimit) };
}

export function recommend(progress: Progress, calls: Call[] = []) {
  const answers = Object.values(progress.results).flat();
  const mastered = answers.filter(Boolean).length;
  const oral = progress.attempts.filter(item => Object.hasOwn(focus, item.result)).slice(-6);
  const clear = oral.filter(item => item.result === "clear").length;
  const exercises = progress.attempts.filter(item => item.result === "right" || item.result === "miss").slice(-6);
  const recent = exercises.filter(item => item.result === "right").length;
  const struggling = (exercises.length >= 3 && recent <= exercises.length / 2) ||
    (oral.length >= 3 && clear <= oral.length / 2);
  const strong = mastered >= 10 && clear >= 3 && clear / oral.length >= 0.75 &&
    (exercises.length === 0 || recent / exercises.length >= 0.75);
  const profile = skillProfile(calls);
  const repeatedSkill = profile.find(item => item.supported >= 2 && item.supported > item.improving);
  const advancing = profile.filter(item => item.improving >= 2 && item.improving > item.supported).length;
  const base = struggling ? 0 : strong ? 2 : mastered >= 4 || clear >= 3 ? 1 : 0;
  const level: Level = struggling ? 0 : repeatedSkill ? (base === 2 ? 1 : 0)
    : advancing >= 3 && base === 1 && mastered >= 6 ? 2 : advancing >= 2 && !base ? 1 : base;
  const reason = repeatedSkill ? "En varias charlas necesitaste apoyo en " + labels[repeatedSkill.skill].toLowerCase() + ". Vamos a reforzarlo."
    : struggling ? "Tus últimos intentos indican que conviene bajar el ritmo."
    : level > base ? "Avanzaste en " + advancing + " áreas en tus últimas llamadas y repasos."
    : level === 2 ? "Ya resolviste diez frases o más y se te entiende bien en los últimos intentos."
    : level === 1 ? "Ya resolviste cuatro frases o lograste tres intentos claros."
    : "Empezá con cuatro aciertos o tres intentos de voz claros para subir el ritmo.";

  const practice = oral.filter(item => item.lesson === progress.selected && item.turn >= 0);
  const last = practice.at(-1);
  const target = last && last.result !== "clear" ? last.turn
    : progress.results[progress.selected].findIndex(value => value === false);
  const turns = lessons.find(lesson => lesson.id === progress.selected)!.turns;
  const order = turns.map((turn, i) => ({ i, length: turn.answer.length }))
    .sort((a, b) => level === 2 ? b.length - a.length : a.length - b.length);
  const suggested = target >= 0 ? target : order.find(({i}) =>
    !practice.some(item => item.turn === i && item.result === "clear"))?.i ?? order[0].i;
  const repeated = (Object.keys(advice) as (keyof typeof advice)[])
    .map(key => ({ key, count: oral.filter(item => item.result === key).length }))
    .sort((a,b) => b.count - a.count)[0];
  const drill = repeated.count >= 2 && oral.slice(-2).some(item => item.result === repeated.key)
    ? { title: focus[repeated.key], advice: advice[repeated.key] } : null;
  return { level, reason, clear, oral: oral.length, suggested, drill, profile };
}
