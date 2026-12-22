import type { Lesson, Turn } from "./course";
import type { Unit } from "./units";
import type { Scene } from "./scenes";

function turn(prompt: string, translation: string, answer: string, meaning: string, note: string,
  exercise: string | [string, string, string], [task, opening, spanish]: [string, string, string]): Turn & { scene: Scene } {
  const base = { prompt, translation, answer, meaning, note, scene: { task, prompt: opening, translation: spanish } };
  return typeof exercise === "string" ? { ...base, gap: exercise } : { ...base, options: exercise };
}

type Foundation = Lesson & { unit: Unit };
export const foundations: Foundation[] = [
  {
    id: "details", title: "Dar tus datos y deletrear", speaker: "Eli",
    unit: {
      setting: "Te anotás en un curso. Practicá con datos inventados y deletreá tu apellido.",
      dialogue: [
        ["What’s your last name?", "¿Cuál es tu apellido?"],
        ["It’s Vega.", "Es Vega."],
        ["Can you spell that, please?", "¿Podés deletrearlo, por favor?"],
        ["Sure. V-E-G-A.", "Claro. V-E-G-A."],
      ],
      grammar: {
        title: "Preguntar con what y usar my y your",
        rule: "My indica que algo es mío. Your se refiere a la persona con la que hablo. Las dos palabras van antes del nombre de la cosa. What’s es la forma corta de what is.",
        pattern: "What’s + your + dato? / My + dato + is + respuesta",
        examples: [
          ["What’s your first name?", "¿Cuál es tu nombre de pila?"],
          ["My last name is Vega.", "Mi apellido es Vega."],
          ["What’s your phone number?", "¿Cuál es tu número de teléfono?"],
        ],
        pitfall: "Para decir la edad usá be. “I’m twenty” significa «tengo veinte años». Para un teléfono decí los dígitos de a uno.",
        check: { question: "Le preguntás a otra persona cómo se llama. “What’s ___ name?”",
          options: ["my", "your", "you"], answer: "your", why: "Your va antes de name y significa «tu». You es la persona, «vos»." },
      },
      usage: {
        phrase: ["Could you repeat that, please?", "¿Podrías repetirlo, por favor?"],
        casual: ["Say that again?", "¿Cómo dijiste?"],
        context: "Con gente de confianza, Say that again? sirve si escuchaste mal. En recepción podés usar la versión con please. Para pedir un ritmo más lento, agregá “More slowly, please”.",
        check: { question: "Te dictan un número muy rápido. ¿Cómo pedís que bajen el ritmo?",
          options: ["More slowly, please.", "I’m thirty.", "Here you go."], answer: "More slowly, please.", why: "Slowly describe cómo querés que te hablen." },
      },
      challenge: "Dale al docente un nombre ficticio, deletreá el apellido y pedí que repita un número.",
    },
    turns: [
      turn("What’s your first name?", "¿Cuál es tu nombre?", "My first name is Anna.", "Mi nombre es Anna.", "First name es el nombre de pila.", ["I’m fine.", "My first name is Anna.", "I’m eighteen."], ["Presentate en una biblioteca.", "Can I have your first name?", "¿Me decís tu nombre?"]),
      turn("And your last name?", "¿Y tu apellido?", "My last name is Lee.", "Mi apellido es Lee.", "Last name significa apellido.", "last", ["Decí tu apellido ficticio al reservar.", "What’s the last name for the booking?", "¿Cuál es el apellido de la reserva?"]),
      turn("How do you spell it?", "¿Cómo se deletrea?", "L-E-E.", "Ele, e, e.", "Cada letra E suena como una i larga en inglés.", ["L-E-E.", "Yes, I do.", "I’m in class."], ["Deletreá el nombre Sam.", "Can you spell Sam?", "¿Podés deletrear Sam?"]),
      turn("How old are you?", "¿Cuántos años tenés?", "I’m twenty years old.", "Tengo veinte años.", "La edad se expresa con be.", "old", ["Inventá una edad para la inscripción.", "How old are you today?", "¿Cuántos años tenés hoy?"]),
    ],
  },
  {
    id: "family", title: "Hablar de tu familia", speaker: "Riley",
    unit: {
      setting: "Mostrás una foto familiar. Presentá a una persona y contá algo sobre ella.",
      dialogue: [
        ["Who’s this?", "¿Quién es?"],
        ["This is my sister, Ana.", "Es mi hermana, Ana."],
        ["Does she have a pet?", "¿Tiene una mascota?"],
        ["Yes, she has a cat.", "Sí, tiene un gato."],
      ],
      grammar: {
        title: "Tener y describir con have y has",
        rule: "Usá have con I, you, we y they. Con he, she e it usá has. En preguntas con does el verbo vuelve a have.",
        pattern: "She + has + cosa / Does + she + have + cosa?",
        examples: [
          ["I have two brothers.", "Tengo dos hermanos."],
          ["He has brown eyes.", "Él tiene ojos marrones."],
          ["Does she have a dog?", "¿Tiene un perro?"],
        ],
        pitfall: "En inglés el adjetivo suele ir antes de lo que describe. Brown eyes significa «ojos marrones». Brown se mantiene igual en plural.",
        check: { question: "Hablás de tu hermana. “She ___ a dog.”", options: ["have", "is", "has"], answer: "has", why: "Con she, la forma afirmativa de have es has." },
      },
      usage: {
        phrase: ["This is my brother.", "Este es mi hermano."],
        casual: ["My folks", "Mis viejos"],
        context: "En una charla informal, my folks suele referirse a tus padres. My parents es la forma neutra. Para hablar de hermanos y hermanas juntos podés decir siblings.",
        check: { question: "¿Cómo dirías my folks en un formulario sobre tus padres?", options: ["My friends", "My parents", "My children"], answer: "My parents", why: "Parents significa padres. Children significa hijos o niños." },
      },
      challenge: "Presentá a un familiar real o inventado y describilo con dos frases.",
    },
    turns: [
      turn("Who’s that in the picture?", "¿Quién está en la foto?", "That’s my brother.", "Es mi hermano.", "Who pregunta por una persona.", ["At home.", "That’s my brother.", "On Friday."], ["Presentá a una prima.", "Who’s next to you?", "¿Quién está a tu lado?"]),
      turn("What’s his name?", "¿Cómo se llama él?", "His name is Max.", "Se llama Max.", "His indica que el nombre es de él.", "His", ["Presentá a una hermana por su nombre.", "What’s her name?", "¿Cómo se llama ella?"]),
      turn("Does he have any pets?", "¿Tiene mascotas?", "Yes, he has a dog.", "Sí, tiene un perro.", "Con he usamos has.", "has", ["Contá si tus padres tienen mascotas.", "Do your parents have a pet?", "¿Tus padres tienen una mascota?"]),
      turn("What color is the dog?", "¿De qué color es el perro?", "It’s black.", "Es negro.", "It se refiere al animal del que estamos hablando.", ["It’s two.", "It’s at home.", "It’s black."], ["Describí el color de un gato.", "Is the cat white or gray?", "¿El gato es blanco o gris?"]),
    ],
  },
  {
    id: "routine", title: "Contar tu rutina", speaker: "Morgan",
    unit: {
      setting: "Un compañero quiere saber cómo es tu mañana. Contale a qué hora empezás y qué hacés después.",
      dialogue: [
        ["What time do you get up?", "¿A qué hora te levantás?"],
        ["I get up at seven.", "Me levanto a las siete."],
        ["Do you work on Sundays?", "¿Trabajás los domingos?"],
        ["No, I don’t. I usually rest.", "No. Suelo descansar."],
      ],
      grammar: {
        title: "Presente simple para hábitos",
        rule: "Para hablar de rutinas con I o you usá el verbo sin cambios. Para preguntar, agregá do antes del sujeto. Para negar usá don’t, la contracción de do not.",
        pattern: "I + verbo / Do + you + verbo? / I + don’t + verbo",
        examples: [
          ["I usually walk to work.", "Suelo ir caminando al trabajo. Usually va antes de walk."],
          ["Do you have breakfast at home?", "¿Desayunás en casa?"],
          ["I don’t work on Sundays.", "No trabajo los domingos."],
        ],
        pitfall: "Con he o she la afirmación lleva -s o -es. “She works” pasa a “Does she work?” o “She doesn’t work”.",
        check: { question: "¿Cómo preguntás si alguien estudia de noche?", options: ["Do you study at night?", "Are you study at night?", "Does you study at night?"], answer: "Do you study at night?", why: "Con you y un verbo de acción, la pregunta empieza con do." },
      },
      usage: {
        phrase: ["At half past seven", "A las siete y media"],
        casual: ["I’m up at seven.", "A las siete ya estoy despierto."],
        context: "En Estados Unidos también vas a escuchar seven thirty para las siete y media. Wake up es despertarse. Get up es levantarse de la cama.",
        check: { question: "Alguien dice “I start at eight thirty”. ¿Cuándo empieza?", options: ["A las ocho", "A las siete y media", "A las ocho y media"], answer: "A las ocho y media", why: "Eight indica la hora y thirty los treinta minutos." },
      },
      challenge: "Describí tu mañana en tres frases y preguntale a otra persona por su horario.",
    },
    turns: [
      turn("When do you get up?", "¿Cuándo te levantás?", "I get up at six.", "Me levanto a las seis.", "At introduce la hora.", "at", ["Decí a qué hora te acostás.", "What time do you go to bed?", "¿A qué hora te acostás?"]),
      turn("What do you have for breakfast?", "¿Qué desayunás?", "I have tea and toast.", "Tomo té y como tostadas.", "Have también se usa para comidas.", ["At six.", "I have tea and toast.", "By bus."], ["Contá qué almorzás.", "What do you have for lunch?", "¿Qué almorzás?"]),
      turn("How do you get to work?", "¿Cómo vas al trabajo?", "I take the bus.", "Tomo el colectivo.", "Take the bus describe el medio de transporte.", ["I take the bus.", "At nine.", "On Tuesday."], ["Explicá cómo llegás a clase.", "Do you walk to class?", "¿Vas a clase caminando?"]),
      turn("Do you work on weekends?", "¿Trabajás los fines de semana?", "No, I don’t.", "No.", "La respuesta corta repite el auxiliar do.", ["It’s Monday.", "At home.", "No, I don’t."], ["Decí si estudiás los viernes.", "Do you study on Fridays?", "¿Estudiás los viernes?"]),
    ],
  },
  {
    id: "likes", title: "Gustos y habilidades", speaker: "Taylor",
    unit: {
      setting: "En una clase de música, contá qué te gusta escuchar y qué instrumento sabés tocar.",
      dialogue: [
        ["Do you like jazz?", "¿Te gusta el jazz?"],
        ["Yes, but I love rock.", "Sí, pero me encanta el rock."],
        ["Can you play guitar?", "¿Sabés tocar la guitarra?"],
        ["No, but I can play bass.", "No, pero sé tocar el bajo."],
      ],
      grammar: {
        title: "Distinguir lo que te gusta de lo que sabés hacer",
        rule: "Usá like para decir qué te gusta y can para expresar una habilidad. Después de can usá la forma base del verbo. Para preguntar, mové can al principio.",
        pattern: "I + like + actividad en -ing / I + can + verbo",
        examples: [
          ["I like singing.", "Me gusta cantar."],
          ["I can play the piano.", "Sé tocar el piano."],
          ["Can you dance? → No, I can’t.", "¿Sabés bailar? → No."],
        ],
        pitfall: "Decí “I can swim”, sin to. Para unir dos ideas parecidas usá and. Para contrastarlas usá but.",
        check: { question: "¿Cómo contás que sabés tocar el bajo?", options: ["I like bass.", "I can play bass.", "I can to play bass."], answer: "I can play bass.", why: "Can expresa habilidad y va seguido de play, sin to." },
      },
      usage: {
        phrase: ["What do you like?", "¿Qué te gusta?"],
        casual: ["I’m into rock.", "Me copa el rock."],
        context: "I’m into se usa entre conocidos para contar qué te interesa. I like rock expresa la misma idea de forma más neutra.",
        check: { question: "Si alguien dice “I’m into soccer”, ¿qué sabés?", options: ["Le gusta el fútbol", "Es profesional", "No sabe jugar"], answer: "Le gusta el fútbol", why: "Into expresa interés. No indica cuánto sabe jugar." },
      },
      challenge: "Decí dos cosas que te gustan y una que sabés hacer. Preguntale a tu compañero qué le gusta.",
    },
    turns: [
      turn("What music do you like?", "¿Qué música te gusta?", "I like pop music.", "Me gusta el pop.", "Para hablar de un género en general se omite the.", ["I like pop music.", "On Friday.", "At the park."], ["Contá cuál es tu deporte favorito.", "What sports do you like?", "¿Qué deportes te gustan?"]),
      turn("Can you sing?", "¿Sabés cantar?", "Yes, I can.", "Sí, sé.", "Contestá con el mismo verbo de la pregunta.", "can", ["Decí si sabés nadar.", "Can you swim?", "¿Sabés nadar?"]),
      turn("Do you play an instrument?", "¿Tocás algún instrumento?", "I play bass.", "Toco el bajo.", "Play se usa para instrumentos y deportes.", "play", ["Contá qué instrumento toca un amigo.", "What does your friend play?", "¿Qué toca tu amigo?"]),
      turn("How often do you practice?", "¿Con qué frecuencia practicás?", "Every day.", "Todos los días.", "How often pregunta por la frecuencia.", ["In my room.", "With my sister.", "Every day."], ["Decí cuándo escuchás música.", "When do you listen to music?", "¿Cuándo escuchás música?"]),
    ],
  },
  {
    id: "home", title: "Describir tu casa", speaker: "Chris",
    unit: {
      setting: "Una visita te ayuda a ordenar. Explicale dónde están tus cosas y qué está pasando en casa.",
      dialogue: [
        ["Where are the keys?", "¿Dónde están las llaves?"],
        ["They’re on the table.", "Están sobre la mesa."],
        ["Is Max in the kitchen?", "¿Está Max en la cocina?"],
        ["Yes, he’s making lunch.", "Sí, está preparando el almuerzo."],
      ],
      grammar: {
        title: "Ubicación y acciones de ahora",
        rule: "Para ubicar algo usá be y una palabra de lugar. Para contar qué está haciendo alguien en este momento, combiná am, is o are con un verbo terminado en -ing.",
        pattern: "Sujeto + be + lugar / Sujeto + be + verbo en -ing",
        examples: [
          ["The cat is under the chair.", "El gato está debajo de la silla."],
          ["My books are on the desk.", "Mis libros están sobre el escritorio."],
          ["I’m reading in my room.", "Estoy leyendo en mi habitación."],
        ],
        pitfall: "I cook every day describe una costumbre. I’m cooking now indica lo que estás haciendo en este momento.",
        check: { question: "Tu amiga está leyendo ahora. “She ___ reading.”", options: ["are", "does", "is"], answer: "is", why: "She lleva is. Después agregás reading para hablar de la acción en curso." },
      },
      usage: {
        phrase: ["Next to the door", "Al lado de la puerta"],
        casual: ["Make yourself at home.", "Sentite como en casa."],
        context: "Usá esta expresión para que una visita se sienta cómoda. Si querés ofrecerle una silla, podés decir “Have a seat”.",
        check: { question: "Entrás y te dicen “Have a seat”. ¿Qué te ofrecen?", options: ["Una bebida", "Tomar asiento", "Salir a pasear"], answer: "Tomar asiento", why: "Seat significa asiento. Es una invitación a sentarte." },
      },
      challenge: "Describí dos objetos de una habitación y contá qué estás haciendo ahora.",
    },
    turns: [
      turn("Where do you live?", "¿Dónde vivís?", "I live in an apartment.", "Vivo en un departamento.", "Usá an antes del sonido de vocal de apartment.", "an", ["Decí en qué ciudad vivís.", "What city do you live in?", "¿En qué ciudad vivís?"]),
      turn("How many bedrooms are there?", "¿Cuántos dormitorios hay?", "There are two.", "Hay dos.", "How many pregunta por una cantidad.", ["On the bed.", "There are two.", "In July."], ["Contá cuántas ventanas hay.", "How many windows are there?", "¿Cuántas ventanas hay?"]),
      turn("Where’s the lamp?", "¿Dónde está la lámpara?", "It’s on the desk.", "Está sobre el escritorio.", "On indica contacto con una superficie.", "on", ["Ubicá un libro en una mochila.", "Where’s your book?", "¿Dónde está tu libro?"]),
      turn("What are you doing now?", "¿Qué estás haciendo ahora?", "I’m cleaning my room.", "Estoy limpiando mi habitación.", "Usá am y cleaning para una acción en curso.", ["I’m cleaning my room.", "Twice a week.", "At six."], ["Contá qué hace tu familia en este momento.", "What are they doing?", "¿Qué están haciendo?"]),
    ],
  },
  {
    id: "help", title: "Pedir ayuda en un viaje", speaker: "Jordan",
    unit: {
      setting: "Está lloviendo y buscás cómo llegar al hotel. Pedí ayuda y confirmá una instrucción antes de salir.",
      dialogue: [
        ["Are you OK?", "¿Estás bien?"],
        ["I’m cold. Can you help me?", "Tengo frío. ¿Me ayudás?"],
        ["Sure. Wait here. I’ll call a taxi.", "Claro. Esperá acá. Voy a llamar un taxi."],
        ["Thanks. Can you say that again?", "Gracias. ¿Podés repetir eso?"],
      ],
      grammar: {
        title: "Pedir ayuda y entender instrucciones",
        rule: "Para pedir algo, empezá con Can you y el verbo. Para dar una instrucción, empezá directamente con el verbo. Si querés indicar que alguien evite una acción, poné don’t delante.",
        pattern: "Can you + verbo + please? / Don’t + verbo",
        examples: [
          ["Can you help me, please?", "¿Me ayudás, por favor?"],
          ["Turn right here.", "Doblá a la derecha acá."],
          ["Don’t cross the street.", "No cruces la calle."],
        ],
        pitfall: "It’s cold describe el tiempo. I’m cold significa que vos tenés frío. Del mismo modo, decí “I’m hungry” si tenés hambre.",
        check: { question: "¿Cómo pedís que te hablen más despacio?", options: ["Can you speak more slowly?", "Can you to speak slowly?", "I can speak slowly."], answer: "Can you speak more slowly?", why: "Can you introduce el pedido. Speak se usa sin to." },
      },
      usage: {
        phrase: ["I don’t understand.", "No entiendo."],
        casual: ["Got it!", "¡Entendido!"],
        context: "Got it! confirma que entendiste. Si escuchaste solo una parte, decí “Sorry, I didn’t catch that” para que te lo vuelvan a decir.",
        check: { question: "La persona repite la dirección y ahora entendiste. ¿Qué decís?", options: ["Say that again?", "I’m lost.", "Got it, thanks!"], answer: "Got it, thanks!", why: "Con Got it confirmás que ya entendiste la indicación." },
      },
      challenge: "Explicá una necesidad, pedí ayuda, pedí que repitan una indicación y confirmá que entendiste.",
    },
    turns: [
      turn("How’s the weather?", "¿Cómo está el tiempo?", "It’s raining.", "Está lloviendo.", "Para hablar del clima usá it.", ["I’m a teacher.", "At noon.", "It’s raining."], ["Contá si hace frío.", "Is it cold outside?", "¿Hace frío afuera?"]),
      turn("How do you feel?", "¿Cómo te sentís?", "I’m tired.", "Estoy cansado.", "Con tired usá el verbo be.", "tired", ["Explicá que tenés hambre.", "Are you hungry?", "¿Tenés hambre?"]),
      turn("What do you need?", "¿Qué necesitás?", "I need a taxi.", "Necesito un taxi.", "Need sirve para expresar una necesidad.", "need", ["Pedí agua.", "How can I help you?", "¿Cómo puedo ayudarte?"]),
      turn("Please wait by the door.", "Por favor, esperá junto a la puerta.", "By the door, right?", "Junto a la puerta, ¿verdad?", "Repetí la parte importante para confirmar.", ["By the door, right?", "I’m from here.", "It’s Tuesday."], ["Confirmá dónde esperar el colectivo.", "Wait in front of the hotel.", "Esperá frente al hotel."]),
    ],
  },
];
