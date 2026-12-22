import type { Check } from "./units";
import type { Progress } from "./progress";

export const levelsCEFR = [
  ["A1", "Primeros pasos", "Presentarte, entender indicaciones breves y pedir lo que necesitás con ayuda."],
  ["A2", "Situaciones habituales", "Resolver intercambios cotidianos y describir tu entorno y experiencias sencillas."],
  ["B1", "Conversación independiente", "Contar experiencias, explicar planes y desenvolverte en un viaje."],
  ["B2", "Opinión y debate", "Sostener una conversación fluida y defender un punto de vista con argumentos."],
  ["C1", "Uso avanzado", "Expresarte con precisión en situaciones sociales, académicas y profesionales."],
  ["C2", "Dominio", "Integrar fuentes complejas y comunicar matices con naturalidad."],
] as const;

export type Block = {
  id: string; title: string; lessons: string[]; goal: string;
  text: string; reading: Check; writing: string; example: string; speaking: string;
};

export const blocks: Block[] = [
  {
    id: "people", title: "Conocer gente", lessons: ["hello", "details", "family"],
    goal: "Presentarte, deletrear un apellido, decir tu edad y describir a tu familia.",
    text: "Hi! I’m Nick Lee. I’m 19. My sister Ava is 21. We live in Boston.",
    reading: { question: "¿Quién tiene 21 años?", options: ["Nick", "Ava", "Los dos"], answer: "Ava", why: "My sister Ava is 21 indica la edad de la hermana de Nick." },
    writing: "Respondé con un nombre ficticio, tu edad inventada y una ciudad.",
    example: "Hi! I’m Mia. I’m twenty. I live in Denver.",
    speaking: "Presentate sin leer, deletreá tu apellido y preguntale a alguien de dónde es.",
  },
  {
    id: "life", title: "Tu día a día", lessons: ["routine", "likes", "home"],
    goal: "Contar tu rutina, hablar de gustos y habilidades y ubicar cosas en casa.",
    text: "I work from home on Mondays. I start at nine. My guitar is next to my desk. I play after work.",
    reading: { question: "¿Cuándo toca la guitarra?", options: ["Antes del trabajo", "A las nueve", "Después de trabajar"], answer: "Después de trabajar", why: "After work indica lo que hace después de trabajar." },
    writing: "Escribí cuándo empezás el día y qué te gusta hacer en casa.",
    example: "I get up at eight. I like reading in my room.",
    speaking: "Contá dos cosas que hacés todos los días y una que estás haciendo ahora. Preguntá por otro horario.",
  },
  {
    id: "town", title: "Por la ciudad", lessons: ["coffee", "shop", "directions"],
    goal: "Pedir comida, entender precios y talles, comprar y seguir indicaciones.",
    text: "Park Café • Next to the bank • Coffee $3 • Tea $2 • Cash only.",
    reading: { question: "¿Cómo podés pagar?", options: ["Solo en efectivo", "Solo con tarjeta", "De las dos formas"], answer: "Solo en efectivo", why: "Cash significa efectivo y only indica que es la única opción." },
    writing: "Mandá un mensaje diciendo dónde está el café y cuánto cuesta un té.",
    example: "The café is next to the bank. Tea is two dollars.",
    speaking: "Preguntá cómo llegar al café, pedí una bebida y averiguá el precio.",
  },
  {
    id: "travel", title: "Planes y viajes", lessons: ["plans", "hotel", "help"],
    goal: "Acordar una fecha, registrarte en un hotel, hablar del clima y pedir ayuda.",
    text: "Saturday, May 4 • Rain today! Meet at the hotel at 5 p.m. Bring an umbrella.",
    reading: { question: "¿Cuándo es el encuentro?", options: ["El sábado a las cinco de la mañana", "El sábado a las cinco de la tarde", "El domingo a las cinco"], answer: "El sábado a las cinco de la tarde", why: "Saturday es sábado. 5 p.m. equivale a las 17." },
    writing: "Confirmá el día y la hora del encuentro y preguntá dónde esperar.",
    example: "Saturday at five works for me. Where should I wait?",
    speaking: "Coordiná una salida, preguntá por el clima y pedí que repitan la hora más despacio.",
  },
];

export function blockOf(id: string) {
  return blocks.find(block => block.lessons.includes(id))!;
}

export const checkpointKeys = (id: string) => ["reading", "writing", "speaking"].map(skill => id + "-" + skill);

export function courseProgress(progress: Progress) {
  const studied = new Set(progress.studied);
  const sections = blocks.map(block => {
    const units = block.lessons.map(id => {
      const theory = Number(studied.has(id + "-grammar")) + Number(studied.has(id + "-usage"));
      const listening = progress.results[id].filter(Boolean).length;
      const done = theory === 2 && progress.results[id].every(Boolean);
      return { id, theory, listening, done };
    });
    const checks = checkpointKeys(block.id).filter(key => studied.has(key)).length;
    const completed = units.filter(unit => unit.done).length;
    const done = completed === units.length && checks === 3;
    return { block, units, checks, completed, done };
  });
  const next = sections.find(section => !section.done);
  const unit = next?.units.find(unit => !unit.done);
  return {
    sections, completed: sections.filter(section => section.done).length,
    theory: sections.flatMap(section => section.units).reduce((sum, item) => sum + item.theory, 0),
    next: next && { id: unit?.id ?? next.block.lessons.at(-1)!,
      activity: !unit ? "checkpoint" : unit.theory < 2 ? "lesson" : "listening" },
  };
}
