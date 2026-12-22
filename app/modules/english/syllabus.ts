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
    id: "people", title: "Primeros encuentros", lessons: ["hello", "details", "greetings"],
    goal: "Saludar, presentarte, deletrear un apellido y despedirte.",
    text: "Hi! I’m Nick Lee. I’m 19. My sister Ava is 21. We live in Boston.",
    reading: { question: "¿Quién tiene 21 años?", options: ["Nick", "Ava", "Los dos"], answer: "Ava", why: "My sister Ava is 21 indica la edad de la hermana de Nick." },
    writing: "Respondé con un nombre ficticio, tu edad inventada y una ciudad.",
    example: "Hi! I’m Mia. I’m twenty. I live in Denver.",
    speaking: "Presentate sin leer, deletreá tu apellido y preguntale a alguien de dónde es.",
  },
  {
    id: "about", title: "Sobre vos", lessons: ["origin", "jobs", "contact"],
    goal: "Contar de dónde sos, a qué te dedicás y cómo pueden contactarte.",
    text: "I’m Ana, a nurse from Peru. I live in Seattle. My new number ends in 42.",
    reading: { question: "¿Dónde vive Ana?", options: ["En Perú", "En Seattle", "En Lima"], answer: "En Seattle", why: "From indica el origen. I live in indica dónde vive ahora." },
    writing: "Completá un perfil con nombre, lugar de origen y ocupación ficticios.",
    example: "I’m Sam. I’m from Canada. I’m a cook.",
    speaking: "Presentate y dictá los últimos cuatro dígitos de un teléfono inventado.",
  },
  {
    id: "relatives", title: "Familia y descripciones", lessons: ["family", "looks", "owners"],
    goal: "Presentar familiares, describir su aspecto y decir de quién es cada cosa.",
    text: "My dad is tall. My sister has short hair. The yellow bike is hers.",
    reading: { question: "¿De quién es la bicicleta?", options: ["Del padre", "De quien escribe", "De la hermana"], answer: "De la hermana", why: "Hers significa de ella y retoma a la hermana." },
    writing: "Describí a dos familiares y mencioná un objeto de uno de ellos.",
    example: "My brother is tall. My aunt has gray hair. This is my aunt’s bag.",
    speaking: "Presentá a una persona de una foto y preguntá por un objeto que lleva.",
  },
  {
    id: "house", title: "Tu casa", lessons: ["rooms", "furniture", "home"],
    goal: "Nombrar ambientes y muebles, ubicar objetos y contar qué pasa ahora.",
    text: "Apartment for rent. Two bedrooms, one bathroom and a small kitchen. No garage.",
    reading: { question: "¿Qué falta en el departamento?", options: ["Cochera", "Cocina", "Baño"], answer: "Cochera", why: "No garage indica que no hay cochera." },
    writing: "Escribí un anuncio corto con dos ambientes y un mueble.",
    example: "There’s a kitchen and a bedroom. There’s a table in the kitchen.",
    speaking: "Decí dónde están las llaves y qué está haciendo alguien en casa.",
  },
  {
    id: "life", title: "Tu día a día", lessons: ["routine", "hours", "frequency"],
    goal: "Contar tu rutina, preguntar la hora y decir con qué frecuencia hacés algo.",
    text: "I work from home on Mondays. I start at nine. My guitar is next to my desk. I play after work.",
    reading: { question: "¿Cuándo toca la guitarra?", options: ["Antes del trabajo", "A las nueve", "Después de trabajar"], answer: "Después de trabajar", why: "After work indica lo que hace después de trabajar." },
    writing: "Escribí cuándo empezás el día y qué te gusta hacer en casa.",
    example: "I get up at eight. I like reading in my room.",
    speaking: "Contá dos cosas que hacés todos los días y una que estás haciendo ahora. Preguntá por otro horario.",
  },
  {
    id: "food", title: "Comidas y bebidas", lessons: ["coffee", "menu", "groceries"],
    goal: "Hacer un pedido, elegir del menú y hablar de cantidades.",
    text: "Lunch special • Soup or salad, chicken and rice. A glass of water is included. Coffee is extra.",
    reading: { question: "¿Qué bebida está incluida?", options: ["Café", "Agua", "Té"], answer: "Agua", why: "A glass of water es un vaso de agua. Extra se paga aparte." },
    writing: "Pedí una comida y una bebida para llevar.",
    example: "I’d like a salad and some water to go, please.",
    speaking: "Preguntá si hay pan y pedí dos porciones de algo que te guste.",
  },
  {
    id: "town", title: "Por la ciudad", lessons: ["places", "directions", "transit"],
    goal: "Identificar lugares, seguir indicaciones y viajar en transporte público.",
    text: "Bus 9 stops at Park Café, across from the bank. Last bus to the station at 8 p.m.",
    reading: { question: "¿Dónde para el colectivo?", options: ["En el café", "En la escuela", "En el hotel"], answer: "En el café", why: "Stops at indica el lugar de la parada." },
    writing: "Mandá un mensaje indicando dónde está el café y cuándo sale el último colectivo.",
    example: "The café is across from the bank. The last bus leaves at eight.",
    speaking: "Preguntá cómo llegar a la estación y confirmá qué colectivo tomar.",
  },
  {
    id: "shopping", title: "De compras", lessons: ["colors", "shop", "prices"],
    goal: "Elegir prendas, pedir otro talle y entender el precio y los medios de pago.",
    text: "Blue jeans $30. Green shirts $15. Cash only. Open until six.",
    reading: { question: "¿Cómo podés pagar?", options: ["Con tarjeta", "Con cualquier medio", "Solo en efectivo"], answer: "Solo en efectivo", why: "Cash only significa que solo aceptan efectivo." },
    writing: "Contale a un amigo cuánto cuestan dos prendas.",
    example: "The jeans are thirty dollars. The shirts are fifteen dollars.",
    speaking: "Pedí probarte una prenda de otro color y preguntá por el precio.",
  },
  {
    id: "leisure", title: "Tiempo libre", lessons: ["likes", "sports", "plans"],
    goal: "Hablar de música y deportes, contar qué sabés hacer y organizar una salida.",
    text: "Band practice on Sunday at 4 p.m. Bring your bass. We have a piano here.",
    reading: { question: "¿Qué tenés que llevar?", options: ["El piano", "El bajo", "La batería"], answer: "El bajo", why: "Bring your bass pide llevar el bajo al ensayo." },
    writing: "Aceptá la invitación y confirmá qué instrumento llevás.",
    example: "Sunday works for me. I can bring my bass.",
    speaking: "Invitá a alguien a hacer una actividad y acuerden una hora y un lugar.",
  },
  {
    id: "travel", title: "De viaje", lessons: ["airport", "hotel", "help"],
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
