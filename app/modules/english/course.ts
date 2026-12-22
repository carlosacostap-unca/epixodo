import { foundations } from "./foundations";
import { additional } from "./additional";
import { blocks } from "./syllabus";
import type { Scene } from "./scenes";

export type Turn = {
  scene?: Scene;
  prompt: string;
  translation: string;
  answer: string;
  meaning: string;
  note: string;
} & (
  | { options: [string, string, string] }
  | { gap: string }
);

export type Lesson = {
  id: string;
  title: string;
  speaker: string;
  turns: Turn[];
};

const situations: Lesson[] = [
  {
    id: "hello", title: "Presentarte", speaker: "Maya",
    turns: [
      {
        prompt: "Hi, I’m Maya. What’s your name?", translation: "Hola, soy Maya. ¿Cómo te llamás?",
        options: ["I’m fine, thanks.", "I’m Alex. Nice to meet you!", "I’m twenty years old."],
        answer: "I’m Alex. Nice to meet you!", meaning: "Soy Alex. ¡Mucho gusto!",
        note: "Usá “I’m” seguido de tu nombre para presentarte. “I’m fine” cuenta cómo estás.",
      },
      {
        prompt: "Nice to meet you, too! Where are you from?", translation: "¡Igualmente! ¿De dónde sos?",
        gap: "from", answer: "I’m from Argentina.", meaning: "Soy de Argentina.",
        note: "“From” indica origen. Probá decirlo en voz alta con tu ciudad.",
      },
      {
        prompt: "What do you do?", translation: "¿A qué te dedicás?",
        options: ["I work in education.", "I’m from Córdoba.", "I’m doing well, thanks."],
        answer: "I work in education.", meaning: "Trabajo en educación.",
        note: "“What do you do?” pregunta por tu ocupación. Para preguntar cómo estás se usa “How are you?”.",
      },
      {
        prompt: "It was great talking to you. See you tomorrow!", translation: "Fue un gusto charlar con vos. ¡Hasta mañana!",
        gap: "tomorrow", answer: "See you tomorrow!", meaning: "¡Hasta mañana!",
        note: "“See you” sirve para despedirte. Podés agregar “tomorrow” o un día, como en “See you Monday”.",
      },
    ],
  },
  {
    id: "coffee", title: "Pedir un café", speaker: "Sam",
    turns: [
      {
        prompt: "Good morning! What can I get you?", translation: "¡Buen día! ¿Qué te sirvo?",
        options: ["It’s on the table.", "I’m here every morning.", "I’d like a coffee, please."],
        answer: "I’d like a coffee, please.", meaning: "Quisiera un café, por favor.",
        note: "“I’d like” es la forma corta de “I would like”. Sirve para pedir algo con amabilidad.",
      },
      {
        prompt: "Small or large?", translation: "¿Chico o grande?",
        gap: "large", answer: "A large one, please.", meaning: "Uno grande, por favor.",
        note: "“One” reemplaza a “coffee” para evitar repetirlo.",
      },
      {
        prompt: "Is that for here or to go?", translation: "¿Para tomar acá o para llevar?",
        options: ["To go, please.", "At eight o’clock.", "Just a little milk."],
        answer: "To go, please.", meaning: "Para llevar, por favor.",
        note: "Si querés quedarte en el lugar, contestá “For here, please”.",
      },
      {
        prompt: "That’ll be four dollars.", translation: "Son cuatro dólares.",
        gap: "by", answer: "Can I pay by card?", meaning: "¿Puedo pagar con tarjeta?",
        note: "Decimos “by card” para pagar con tarjeta y “in cash” para pagar en efectivo.",
      },
    ],
  },
  {
    id: "directions", title: "Pedir indicaciones", speaker: "Jo",
    turns: [
      {
        prompt: "You look lost. Can I help you?", translation: "Parece que te perdiste. ¿Te ayudo?",
        options: ["I’m a good driver.", "Yes, where’s the train station?", "It’s a lovely day."],
        answer: "Yes, where’s the train station?", meaning: "Sí, ¿dónde queda la estación de tren?",
        note: "“Where’s” es la forma corta de “where is”. Usala para preguntar por un lugar.",
      },
      {
        prompt: "Go straight for two blocks.", translation: "Seguí derecho dos cuadras.",
        gap: "far", answer: "Is it far from here?", meaning: "¿Está lejos de acá?",
        note: "“Far” significa lejos. Para saber la distancia, preguntá “How far is it?”.",
      },
      {
        prompt: "No, it’s close. Turn left at the bank.", translation: "No, está cerca. Doblá a la izquierda en el banco.",
        options: ["So I turn right?", "So I go past the station?", "Left at the bank, right?"],
        answer: "Left at the bank, right?", meaning: "A la izquierda en el banco, ¿no?",
        note: "Al final de una frase, “right?” pide confirmación. En “turn right” significa derecha.",
      },
      {
        prompt: "Exactly. The station is next to the park.", translation: "Exacto. La estación está al lado del parque.",
        gap: "for", answer: "Thanks for your help!", meaning: "¡Gracias por tu ayuda!",
        note: "Después de “thanks” usá “for” para decir qué agradecés.",
      },
    ],
  },
  {
    id: "plans", title: "Organizar una salida", speaker: "Leo",
    turns: [
      {
        prompt: "Are you free on Saturday?", translation: "¿Estás libre el sábado?",
        options: ["Yes, after lunch.", "Yes, it’s free.", "Lunch is delicious."],
        answer: "Yes, after lunch.", meaning: "Sí, después de almorzar.",
        note: "“Free” puede significar libre o gratis. Acá te preguntan si tenés tiempo.",
      },
      {
        prompt: "Would you like to see a movie?", translation: "¿Te gustaría ver una película?",
        gap: "love", answer: "I’d love to!", meaning: "¡Me encantaría!",
        note: "“I’d love to” acepta una invitación con entusiasmo. No hace falta repetir el plan.",
      },
      {
        prompt: "How about the six o’clock show?", translation: "¿Qué te parece la función de las seis?",
        options: ["It takes six hours.", "Six works for me.", "There are six people."],
        answer: "Six works for me.", meaning: "Las seis me viene bien.",
        note: "“Works for me” indica que una propuesta te conviene.",
      },
      {
        prompt: "Where should we meet?", translation: "¿Dónde nos encontramos?",
        gap: "at", answer: "Let’s meet at the entrance.", meaning: "Encontrémonos en la entrada.",
        note: "“At” señala un punto de encuentro concreto. “Let’s” propone hacer algo juntos.",
      },
    ],
  },
  {
    id: "hotel", title: "Llegar al hotel", speaker: "Kim",
    turns: [
      {
        prompt: "Welcome! Do you have a reservation?", translation: "¡Te damos la bienvenida! ¿Tenés una reserva?",
        options: ["No, I’m not hungry.", "My room has a window.", "Yes, it’s under García."],
        answer: "Yes, it’s under García.", meaning: "Sí, está a nombre de García.",
        note: "En una reserva, “under” indica el nombre con el que se registró.",
      },
      {
        prompt: "How long are you staying?", translation: "¿Cuánto tiempo te quedás?",
        gap: "For", answer: "For two nights.", meaning: "Por dos noches.",
        note: "“How long” pregunta por la duración. Respondé con “for” y un período.",
      },
      {
        prompt: "Here’s your key. Breakfast is included.", translation: "Acá tenés la llave. El desayuno está incluido.",
        options: ["What time is breakfast?", "How much extra is breakfast?", "I don’t have a key."],
        answer: "What time is breakfast?", meaning: "¿A qué hora es el desayuno?",
        note: "“Included” indica que ya está en el precio. “What time” pregunta por el horario.",
      },
      {
        prompt: "From seven to ten. Anything else?", translation: "De siete a diez. ¿Algo más?",
        gap: "password", answer: "What’s the Wi-Fi password?", meaning: "¿Cuál es la contraseña del wifi?",
        note: "En inglés el tipo de contraseña va primero, como en “Wi-Fi password” o “email password”.",
      },
    ],
  },
  {
    id: "shop", title: "Comprar ropa", speaker: "Robin",
    turns: [
      {
        prompt: "Hi! What are you looking for?", translation: "¡Hola! ¿Qué estás buscando?",
        options: ["I’m looking at you.", "I’m looking for a jacket.", "It looks nice."],
        answer: "I’m looking for a jacket.", meaning: "Estoy buscando una campera.",
        note: "“Look for” significa buscar. “Look at” significa mirar algo o a alguien.",
      },
      {
        prompt: "How about this blue one?", translation: "¿Qué te parece esta azul?",
        gap: "try", answer: "Can I try it on?", meaning: "¿Me la puedo probar?",
        note: "“Try on” significa probarse ropa. Cuando usás “it”, va entre las dos palabras.",
      },
      {
        prompt: "Of course. What size do you need?", translation: "Por supuesto. ¿Qué talle necesitás?",
        options: ["Blue, please.", "It’s twenty dollars.", "A medium, please."],
        answer: "A medium, please.", meaning: "Un talle mediano, por favor.",
        note: "“Size” es el talle. Los más comunes son “small”, “medium” y “large”.",
      },
      {
        prompt: "How does it fit?", translation: "¿Cómo te queda?",
        gap: "much", answer: "It fits well. How much is it?", meaning: "Me queda bien. ¿Cuánto cuesta?",
        note: "“How much” pregunta por el precio. Para contar objetos, usá “how many”.",
      },
    ],
  },
];

const catalog = [...situations, ...foundations, ...additional];
export const lessons = blocks.flatMap(block => block.lessons.map(id => {
  const lesson = catalog.find(item => item.id === id);
  if (!lesson) throw new Error("Falta la lección " + id);
  return lesson;
}));
