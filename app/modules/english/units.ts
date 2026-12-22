import type { Lesson } from "./course";
import { foundations } from "./foundations";
import { additional } from "./additional";

type Line = [english: string, spanish: string];
export type Check = {
  question: string;
  options: [string, string, string];
  answer: string;
  why: string;
};
export type Unit = {
  setting: string;
  dialogue: [Line, Line, Line, Line];
  grammar: {
    title: string;
    pattern: string;
    rule: string;
    examples: [Line, Line, Line];
    pitfall: string;
    check: Check;
  };
  usage: {
    phrase: Line;
    casual: Line;
    context: string;
    check: Check;
  };
  challenge: string;
};

const units: Record<string, Unit> = {
  ...Object.fromEntries([...foundations, ...additional].map(item => [item.id, item.unit])),
  hello: {
    setting: "Llegás a tu primera clase de cocina en Chicago. Saludá a tu compañero y contale de dónde sos.",
    dialogue: [
      ["Hey, I’m Ben. What’s your name?", "Hola, soy Ben. ¿Cómo te llamás?"],
      ["I’m Dani. Nice to meet you!", "Soy Dani. ¡Mucho gusto!"],
      ["Nice to meet you, too! Where are you from?", "¡Igualmente! ¿De dónde sos?"],
      ["I’m from Mendoza. How about you?", "Soy de Mendoza. ¿Y vos?"],
    ],
    grammar: {
      title: "Presentarte con el verbo be",
      rule: "Be significa «ser» o «estar». En español podés decir «soy de Mendoza». En inglés necesitás el sujeto, la persona de quien hablás. Con I (yo) usás am y con you (vos) usás are. Para preguntar, poné el verbo antes del sujeto.",
      pattern: "I + am + from + lugar",
      examples: [
        ["I am from Mendoza. → I’m from Mendoza.", "Soy de Mendoza. I’m une I y am al hablar."],
        ["I’m not from Chicago.", "No soy de Chicago. Agregá not después del verbo."],
        ["You’re from Lima. → Are you from Lima?", "Sos de Lima. → ¿Sos de Lima?"],
      ],
      pitfall: "Where are you? pregunta dónde estás ahora. Para preguntar por el origen, agregá from al final. Where are you from?",
      check: { question: "Ya sabés que Ben está en Chicago. ¿Cómo le preguntás de dónde es?",
        options: ["Where are you?", "Where are you from?", "Where you are from?"],
        answer: "Where are you from?", why: "Where va primero, después are y luego you. From indica el origen." },
    },
    usage: {
      phrase: ["How about you?", "¿Y vos?"],
      casual: ["What’s up?", "¿Qué onda?"],
      context: "How about you? devuelve la misma pregunta. What’s up? es un saludo informal entre conocidos. Podés contestar “Not much. You?” (Nada especial. ¿Vos?). Con alguien que recién conocés, “How are you?” es más neutro.",
      check: { question: "Acabás de decir “I’m from Mendoza”. Querés que Ben también te cuente su origen. ¿Cómo seguís?",
        options: ["What’s up?", "See you!", "How about you?"], answer: "How about you?",
        why: "How about you? retoma lo que ya estaban hablando sin repetir la pregunta entera." },
    },
    challenge: "Presentate con tu nombre, contá de dónde sos y devolvé la pregunta.",
  },
  coffee: {
    setting: "Entrás a una cafetería antes del trabajo. Pedí algo para llevar y respondé cuando te ofrezcan algo más.",
    dialogue: [
      ["Morning! What can I get you?", "¡Buen día! ¿Qué te sirvo?"],
      ["I’d like a tea to go, please.", "Quisiera un té para llevar, por favor."],
      ["Sure. Anything else?", "Claro. ¿Algo más?"],
      ["I’m good, thanks.", "Así estoy bien, gracias."],
    ],
    grammar: {
      title: "Pedir algo con I’d like",
      rule: "I’d like es la forma corta de I would like (quisiera). Si pedís una cosa, nombrala justo después de like. Si querés hacer algo, agregá to antes del verbo.",
      pattern: "I’d like + cosa / I’d like + to + acción",
      examples: [
        ["I’d like a sandwich.", "Quisiera un sándwich. A indica una unidad."],
        ["I’d like to pay.", "Quisiera pagar. To pay expresa la acción."],
        ["Would you like some milk?", "¿Querés un poco de leche? Para ofrecer, poné would antes de you."],
      ],
      pitfall: "I like coffee significa que te gusta el café en general. I’d like a coffee es lo que dirías para pedir uno ahora. Escuchá la d al final de I’d.",
      check: { question: "Querés pagar con tarjeta. Completá “I’d like ___ by card.”",
        options: ["to pay", "pay", "paying"], answer: "to pay",
        why: "Después de would like, una acción se expresa con to y el verbo en su forma base." },
    },
    usage: {
      phrase: ["To go, please.", "Para llevar, por favor."],
      casual: ["I’m good, thanks.", "Así estoy bien, gracias."],
      context: "Después de una oferta, I’m good es una forma informal de decir que ya tenés lo que necesitás. Si te preguntan cómo estás, la misma frase significa «estoy bien». Para rechazar una oferta de forma neutra, usá “No, thank you”.",
      check: { question: "Te ofrecen una medialuna y ya tenés todo lo que querías. ¿Qué respondés?",
        options: ["For here, please.", "I’m good, thanks.", "I’d love one!"], answer: "I’m good, thanks.",
        why: "Estás rechazando otra cosa con amabilidad. For here solo indica dónde vas a comer." },
    },
    challenge: "Pedí una bebida para llevar, rechazá un extra y preguntá si podés pagar con tarjeta.",
  },
  directions: {
    setting: "Salís del subte y buscás un banco. Preguntá dónde queda y confirmá si podés llegar caminando.",
    dialogue: [
      ["Hey, do you need a hand?", "¿Necesitás una mano?"],
      ["Yes, is there a bank near here?", "Sí, ¿hay un banco cerca de acá?"],
      ["There’s one around the corner.", "Hay uno a la vuelta."],
      ["Great! Is it on the left?", "¡Genial! ¿Está a la izquierda?"],
    ],
    grammar: {
      title: "Decir que hay algo con there is y there are",
      pattern: "Is there + a/an + lugar? / Are there + any + lugares?",
      rule: "En español usamos «hay» para uno o varios lugares. En inglés elegí is para uno y are para varios. Al preguntar, intercambiá el orden del verbo y there.",
      examples: [
        ["There’s a bank on Main Street.", "Hay un banco en la calle Main. There’s equivale a there is."],
        ["There are two banks on this block.", "Hay dos bancos en esta cuadra. Banks va en plural."],
        ["Are there any banks nearby?", "¿Hay bancos cerca? Any es habitual al preguntar si hay alguno."],
      ],
      pitfall: "Is there a bank? pregunta si hay algún banco. Where’s the bank? pide la ubicación de un banco que ya tenés en mente.",
      check: { question: "Preguntá si hay paradas cerca. “___ any bus stops nearby?”",
        options: ["Is there", "There are", "Are there"], answer: "Are there",
        why: "Stops está en plural. Para hacer la pregunta, are va delante de there." },
    },
    usage: {
      phrase: ["Around the corner", "A la vuelta"],
      casual: ["Need a hand?", "¿Necesitás una mano?"],
      context: "Hand significa mano, pero acá significa ayuda. Entre conocidos o en una charla casual se suele omitir “Do you”. Para ofrecer ayuda en un contexto más formal podés decir “May I help you?”.",
      check: { question: "Alguien te ve mirando un mapa y te dice “Need a hand?”. ¿Qué te ofrece?",
        options: ["Ayudarte a ubicarte", "Comprarte el mapa", "Darte la hora"], answer: "Ayudarte a ubicarte",
        why: "Es una oferta de ayuda. Podés aceptar con “Yes, please” y preguntar por el lugar." },
    },
    challenge: "Preguntá si hay una farmacia cerca, confirmá la dirección y agradecé la ayuda.",
  },
  plans: {
    setting: "Una amiga te escribe para salir el sábado. Aceptá la invitación y acuerden la hora y el lugar.",
    dialogue: [
      ["Wanna grab a coffee on Saturday?", "¿Querés ir a tomar un café el sábado?"],
      ["I’m in! What time?", "¡Me sumo! ¿A qué hora?"],
      ["How about three?", "¿Qué te parece a las tres?"],
      ["Three works for me. Let’s meet at the café.", "Las tres me viene bien. Encontrémonos en el café."],
    ],
    grammar: {
      title: "Proponer un plan con let’s y how about",
      pattern: "Let’s + verbo / How about + verbo en -ing?",
      rule: "Let’s incluye a la persona que habla y a quien escucha. Va seguido del verbo en su forma base. How about propone una alternativa y puede llevar una hora, un lugar o una acción terminada en -ing.",
      examples: [
        ["Let’s meet on Friday.", "Encontrémonos el viernes. Usá on con los días."],
        ["How about six o’clock?", "¿Qué te parece a las seis? También podés contestar “Let’s meet at six”."],
        ["How about going to the movies?", "¿Qué te parece ir al cine? Go pasa a going después de about."],
      ],
      pitfall: "Decí “Let’s go”, sin agregar to. Si preferís preguntar con how about, la misma idea se expresa con “How about going?”.",
      check: { question: "Tu amiga propone ir al cine. Sugerí caminar. “How about ___ instead?”",
        options: ["walking", "walk", "to walk"], answer: "walking",
        why: "Para proponer una acción después de how about, usá la forma en -ing." },
    },
    usage: {
      phrase: ["That works for me.", "Eso me viene bien."],
      casual: ["I’m in!", "¡Me sumo!"],
      context: "I’m in es una manera informal de aceptar un plan. Wanna representa cómo suele sonar want to cuando se habla rápido. En un correo de trabajo escribí “Do you want to…?” o “Would you like to…?”.",
      check: { question: "Un amigo propone ir a un recital. ¿Cómo le confirmás que te sumás?",
        options: ["Maybe next time.", "I’m in!", "I can’t make it."], answer: "I’m in!",
        why: "I’m in confirma que vas. Maybe next time deja la invitación para otra ocasión." },
    },
    challenge: "Invitá a alguien a tomar un café. Si no puede, proponé otro día y una hora.",
  },
  hotel: {
    setting: "Llegás al hotel por la noche. Confirmá la duración de tu estadía y preguntá a qué hora empieza el desayuno.",
    dialogue: [
      ["Hi! How long are you staying?", "¡Hola! ¿Cuánto tiempo te quedás?"],
      ["I’m staying for three nights.", "Me quedo tres noches."],
      ["You’re all set. Here’s your key.", "Ya está todo listo. Acá tenés la llave."],
      ["Thanks! What time does breakfast start?", "¡Gracias! ¿A qué hora empieza el desayuno?"],
    ],
    grammar: {
      title: "Preguntar por horarios y duración",
      pattern: "What time + do/does + sujeto + verbo?",
      rule: "What time pide una hora. How long pide una duración. Para preguntar por un horario habitual con un verbo como start, usá does si hablás de una cosa y do si hablás de varias.",
      examples: [
        ["Breakfast starts at seven.", "El desayuno empieza a las siete. En la afirmación, start lleva s."],
        ["What time does breakfast start?", "¿A qué hora empieza el desayuno? Con does, start pierde la s."],
        ["What time do the doors open?", "¿A qué hora abren las puertas? Doors es plural, por eso usás do."],
      ],
      pitfall: "Con el verbo be alcanza con cambiar el orden. “What time is breakfast?” también es correcto. Para responder cuánto tiempo te quedás, usá for y la duración.",
      check: { question: "Preguntá por el horario de la piscina. “What time ___ the pool open?”",
        options: ["are", "do", "does"], answer: "does",
        why: "The pool es singular y open expresa la acción de abrir. Does va delante de the pool." },
    },
    usage: {
      phrase: ["It’s under García.", "Está a nombre de García."],
      casual: ["You’re all set.", "Ya está todo listo."],
      context: "Es muy común escuchar You’re all set en la recepción o en una caja de Estados Unidos. Es una expresión cordial que indica que el trámite terminó. Entre amigos, “All set?” también puede significar «¿Listo para salir?».",
      check: { question: "Te entregan la llave y te dicen “You’re all set”. ¿Qué significa?",
        options: ["Terminaste el registro", "Tenés que volver más tarde", "Falta tu documento"], answer: "Terminaste el registro",
        why: "Por el contexto, ya completaste los pasos necesarios para entrar a tu habitación." },
    },
    challenge: "Hacé el registro a tu nombre, decí cuántas noches te quedás y preguntá por el horario del desayuno.",
  },
  shop: {
    setting: "Estás en una tienda con un amigo. Pedí probarte unas zapatillas y averiguá cuánto cuestan.",
    dialogue: [
      ["Can I help you find anything?", "¿Te ayudo a buscar algo?"],
      ["I like these sneakers. Can I try them on?", "Me gustan estas zapatillas. ¿Me las puedo probar?"],
      ["Of course. They’re on sale today.", "Claro. Hoy están en oferta."],
      ["How much are they?", "¿Cuánto cuestan?"],
    ],
    grammar: {
      title: "Referirte a una o varias prendas",
      pattern: "Can I + try + it/them + on?",
      rule: "Para una prenda usá it y para varias usá them cuando reciben la acción. Try on significa probarse ropa. Si usás it o them, colocá esa palabra en el medio.",
      examples: [
        ["Can I try it on?", "¿Me la puedo probar? Hablás de una sola campera."],
        ["Can I try them on?", "¿Me las puedo probar? Hablás de las zapatillas."],
        ["How much is it? → How much are they?", "¿Cuánto cuesta? → ¿Cuánto cuestan? Al preguntar por el precio, usá they para el plural."],
      ],
      pitfall: "Jeans y pants se usan en plural incluso si hablás de un solo pantalón. Decí “Can I try them on?” y “How much are they?”.",
      check: { question: "Señalás unos jeans. ¿Cómo pedís probártelos?",
        options: ["Can I try on them?", "Can I try them on?", "Can I try it on?"], answer: "Can I try them on?",
        why: "Jeans requiere el plural them, que va entre try y on." },
    },
    usage: {
      phrase: ["They’re on sale.", "Están en oferta."],
      casual: ["That’s a steal!", "¡Es una ganga!"],
      context: "Entre amigos, a steal significa que algo cuesta muy poco para lo que vale. Si querés comentarlo con el vendedor de manera más neutra, podés decir “That’s a great price”.",
      check: { question: "Tu amigo ve unas zapatillas de 100 dólares rebajadas a 25 y dice “That’s a steal!”. ¿Qué piensa?",
        options: ["Que son muy caras", "Que no son de su talle", "Que es una ganga"], answer: "Que es una ganga",
        why: "Acá steal se usa en sentido figurado para destacar el buen precio." },
    },
    challenge: "Pedí probarte una prenda, preguntá su precio y contale a un amigo qué te pareció la oferta.",
  },
};

export function unitFor(lesson: Lesson) {
  return units[lesson.id];
}

export function teachingFocus(lesson: Lesson) {
  const { grammar, usage, challenge } = unitFor(lesson);
  return { tema: grammar.title, regla: grammar.rule, estructura: grammar.pattern, ejemplo: grammar.examples[0][0],
    expresion: usage.phrase, coloquial: usage.casual, contexto: usage.context, objetivo: challenge };
}
