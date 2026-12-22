import { lessons } from "./course";

export const examAreas = ["Escucha", "Lectura", "Gramática y vocabulario", "Escritura", "Expresión oral"];
export const writingCriteria = ["Día y hora", "Lugar de encuentro", "Pregunta para confirmar", "Mensaje comprensible en inglés"];
export const speakingCriteria = ["Presentación", "Actividad cotidiana con horario", "Pregunta al interlocutor", "Inglés comprensible al oído"];

type Question = {
  lesson: string; source: string; prompt: string; options: string[]; correct: number; explanation: string;
};
function item(lesson: string, source: string, prompt: string, options: [string,string,string], correct: number, explanation: string): Question {
  return { lesson, source, prompt, options, correct, explanation };
}

// Four different contexts per section. The second sitting uses a different set of prompts.
export const papers = [
  {
    questions: [
      item("details", "My name is Kelly. That’s K, E, L, L, Y.", "¿Qué nombre deletrea?", ["Kerry", "Kelly", "Katy"], 1, "Se escuchan dos letras L y una Y al final."),
      item("routine", "I get up at seven, but I start work at nine thirty.", "¿A qué hora empieza a trabajar?", ["7:00", "9:00", "9:30"], 2, "Start work indica el comienzo del trabajo. Nine thirty son las nueve y media."),
      item("coffee", "A small tea to go, please. No milk, thanks.", "¿Qué pide la persona?", ["Té chico para llevar", "Café chico con leche", "Té grande para tomar ahí"], 0, "Small indica el tamaño y to go significa para llevar."),
      item("directions", "Go straight for two blocks. Turn right at the school.", "¿Qué debés hacer al llegar a la escuela?", ["Cruzar la calle", "Doblar a la derecha", "Doblar a la izquierda"], 1, "Turn right indica doblar a la derecha."),
      item("family", "This is Noah. His sister lives in Miami. He lives in Boston.", "¿Quién vive en Miami?", ["Noah", "El padre", "La hermana de Noah"], 2, "His sister significa su hermana."),
      item("home", "Your keys are under the blue chair, next to the window.", "¿Dónde están las llaves?", ["Debajo de la silla", "Sobre la silla", "Fuera de la casa"], 0, "Under indica que están debajo."),
      item("shop", "Red T-shirts $12. Blue T-shirts $15. Cash only.", "¿Qué podés comprar con 12 dólares en efectivo?", ["Una remera azul", "Una remera roja", "Dos remeras rojas"], 1, "La roja cuesta doce dólares. Cash only indica que solo aceptan efectivo."),
      item("hotel", "Breakfast 7–10 a.m. • Check-out before 11 a.m. • Pool closed today.", "¿Qué hay que hacer antes de las once?", ["Usar la piscina", "Llegar al hotel", "Dejar la habitación"], 2, "Check-out es la salida del hotel."),
      item("hello", "", "Completá “Where ___ you from?”", ["are", "is", "do"], 0, "Con you usás are. La pregunta pide el lugar de origen."),
      item("likes", "", "Completá “My friend can ___ the piano.”", ["plays", "to play", "play"], 2, "Después de can va el verbo base, sin to."),
      item("plans", "", "Un amigo te invita al cine. ¿Cómo aceptás?", ["Maybe next time.", "I’m in!", "Sorry, I can’t."], 1, "I’m in! es una forma informal de sumarte a un plan."),
      item("help", "", "No entendiste una indicación. ¿Cómo pedís que la repitan?", ["Can you say that again?", "I’m ready.", "Got it!"], 0, "Say that again pide escuchar la frase de nuevo."),
    ],
    writing: "Invitá a un amigo a tomar un café. Proponé día, hora y lugar, y preguntale si puede ir.",
    speaking: "Presentate con un nombre inventado, contá qué hacés por la mañana y a qué hora. Preguntame a qué hora desayuno.",
  },
  {
    questions: [
      item("family", "My brother has two cats and one dog.", "¿Cuántos gatos tiene el hermano?", ["Uno", "Tres", "Dos"], 2, "Two cats son dos gatos."),
      item("home", "The book is on the desk, next to the computer.", "¿Dónde está el libro?", ["En el escritorio", "Debajo de la cama", "En la mochila"], 0, "On the desk significa sobre el escritorio."),
      item("shop", "I need a large green shirt, please.", "¿Qué busca la persona?", ["Una camisa roja chica", "Una camisa verde grande", "Una camisa verde mediana"], 1, "Large es grande y green es verde."),
      item("hotel", "Your room is number thirteen. Breakfast starts at eight.", "¿Qué habitación te dan?", ["30", "8", "13"], 2, "Thirteen es trece. Thirty sería treinta."),
      item("details", "New student • First name: Alex • Last name: Hill • Age: 23", "¿Cuál es el apellido?", ["Hill", "Alex", "New"], 0, "Last name pide el apellido."),
      item("routine", "I take the bus on weekdays. On Sundays I walk to the park.", "¿Cómo va al parque los domingos?", ["En colectivo", "A pie", "En auto"], 1, "Walk significa caminar. Sundays son los domingos."),
      item("directions", "The library is across from the school, between the café and the bank.", "¿Qué hay enfrente de la biblioteca?", ["La escuela", "El banco", "El café"], 0, "Across from indica que está enfrente."),
      item("plans", "Let’s meet on Friday at 6 p.m. outside the movie theater. Bring your ticket!", "¿Cuándo es el encuentro?", ["El viernes por la mañana", "El sábado por la tarde", "El viernes por la tarde"], 2, "Friday es viernes y 6 p.m. son las seis de la tarde."),
      item("hello", "", "Completá “I ___ from Argentina.”", ["are", "am", "is"], 1, "Con I se usa am. I’m es la forma corta."),
      item("likes", "", "Completá “I like ___ to music.”", ["listening", "listen", "listens"], 0, "Para nombrar una actividad después de like, podés usar listening."),
      item("coffee", "", "En una cafetería, ¿cómo pedís algo con amabilidad?", ["I drink tea at home.", "I’m a tea.", "I’d like a tea, please."], 2, "I’d like expresa un pedido cortés."),
      item("help", "", "¿Cómo decís que vos tenés frío?", ["It’s cold.", "I’m cold.", "I have cold."], 1, "I’m cold habla de tu sensación. It’s cold describe el tiempo."),
    ],
    writing: "Invitá a una compañera a caminar. Indicá el día, la hora y el punto de encuentro, y preguntale si le viene bien.",
    speaking: "Presentate con un nombre inventado, contá qué hacés por la noche y a qué hora. Preguntame a qué hora ceno.",
  },
];

export type ExamResult = {
  at: number; paper: number; answers: number[];
  writing: boolean[]; speaking: boolean[]; tips: [string,string];
};

export function validAnswers(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === 12 && value.every(n => Number.isInteger(n) && n >= 0 && n < 3);
}

export function validExam(value: unknown): value is ExamResult {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 6) return false;
  const result = value as ExamResult;
  return Number.isSafeInteger(result.at) && result.at > 0 && result.at < 8640000000000000 &&
    Number.isInteger(result.paper) && !!papers[result.paper] && validAnswers(result.answers) &&
    [result.writing, result.speaking].every(items => Array.isArray(items) && items.length === 4 && items.every(v => typeof v === "boolean")) &&
    Array.isArray(result.tips) && result.tips.length === 2 && result.tips.every(s => typeof s === "string" && s.length > 0 && s.length <= 200);
}

export function examReport(result: ExamResult) {
  const questions = papers[result.paper].questions;
  const right = questions.map((q,i) => q.correct === result.answers[i]);
  const scores = [right.slice(0,4),right.slice(4,8),right.slice(8),result.writing,result.speaking]
    .map(items => items.filter(Boolean).length * 5);
  const total = scores.reduce((sum,n) => sum+n,0);
  const needs = questions.filter((_,i) => !right[i]).map(q => q.lesson);
  if (scores[3] < 20) needs.push("plans");
  if (scores[4] < 20) needs.push(result.speaking[0] ? "routine" : "hello");
  const review = [...new Set(needs)].map(id => lessons.find(lesson => lesson.id === id)!);
  return { scores, total, right, review, passed: total >= 70 && scores.every(n => n >= 10) };
}
