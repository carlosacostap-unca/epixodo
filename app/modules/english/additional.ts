import type { Lesson, Turn } from "./course";
import type { Unit } from "./units";
import { topics, type Example } from "./grammar";

type Exchange = [prompt: string, translation: string, answer: string, meaning: string,
  note: string, exercise: string | [string, string], alternate: string, spanish: string];
type Scenario = {
  id: string; title: string; speaker: string; topic: string;
  setting: string; challenge: string; words: Example[];
  phrase: Example; casual: Example; context: string; distractors: [string,string];
  check: [question: string, answer: string, wrong: string, other: string, why: string];
  lines: [Exchange, Exchange, Exchange, Exchange];
};

function options(answer: string, others: [string,string], seed: number): [string,string,string] {
  const choices: [string,string,string] = [answer,...others];
  const i = seed % 3;
  [choices[0],choices[i]] = [choices[i],choices[0]];
  return choices;
}

function build(spec: Scenario): Lesson & { unit: Unit; words: Example[]; topic: string } {
  const { id, title, speaker, lines, words, topic, setting, challenge, phrase, casual, context } = spec;
  const rule = topics.find(item => item.id === topic)!;
  const [question, answer, wrong, other, why] = spec.check;
  const choices = options(answer, [wrong, other], question.length);
  const turns = lines.map(([prompt, translation, answer, meaning, note, exercise, opening, spanish], i): Turn => {
    const scene = { task: challenge, prompt: opening, translation: spanish };
    const base = { prompt, translation, answer, meaning, note, scene };
    return typeof exercise === "string" ? { ...base, gap: exercise } :
      { ...base, options: options(answer,exercise,answer.length + i) };
  });
  const [a,b] = turns;
  return { id, title, speaker, turns, words, topic, unit: {
    setting, challenge,
    dialogue: [[a.prompt,a.translation],[a.answer,a.meaning],[b.prompt,b.translation],[b.answer,b.meaning]],
    grammar: { title: rule.title, rule: rule.rule, pattern: rule.pattern, examples: rule.examples, pitfall: rule.pitfall,
      check: { question, options: choices, answer, why } },
    usage: { phrase, casual, context, check: {
      question: "En esta situación, ¿qué significa “" + casual[0] + "”?",
      options: options(casual[1],spec.distractors,id.length + casual[0].length), answer: casual[1], why: context,
    } },
  }};
}

const scenarios: Scenario[] = [
  {
    id: "greetings", title: "Saludar y despedirte", speaker: "Jordan", topic: "pronouns",
    check: ["Ben and I work together. ___ are coworkers.","We","He","They","Ben and I te incluye. El pronombre es we."],
    setting: "Llegás temprano al trabajo y conocés a un compañero. Saludalo y presentale a otra persona.",
    challenge: "Saludá según la hora, presentá a un amigo y despedite hasta mañana.",
    words: [["Coworker","Compañero de trabajo"],["Friend","Amigo"],["Everyone","Todos"],["Later","Más tarde"],["Tomorrow","Mañana"]],
    phrase: ["Nice to meet you.","Mucho gusto."], casual: ["Catch you later!","¡Nos vemos después!"],
    context: "Entre amigos, catch you later sirve para despedirte sin acordar una hora. En una reunión podés decir goodbye.", distractors: ["¡Llegaste tarde!","¡Pasá, por favor!"],
    lines: [
      ["Good morning! I’m Jordan.","¡Buen día! Soy Jordan.","Hi, I’m Val.","Hola, soy Val.","Hi es un saludo breve.",["Good night.","He’s at work."],"Hi! I’m Lee. And you?","¡Hola! Soy Lee. ¿Y vos?"],
      ["Who’s your friend?","¿Quién es tu amigo?","This is Ben.","Este es Ben.","This is sirve para presentar a alguien.","This","Who’s that with you?","¿Quién está con vos?"],
      ["Do you work together?","¿Trabajan juntos?","Yes, we do.","Sí, trabajamos juntos.","We incluye a quien responde.","we","Are you classmates?","¿Son compañeros de clase?"],
      ["See you tomorrow!","¡Hasta mañana!","See you then!","¡Hasta entonces!","Then retoma el momento mencionado.",["I’m a teacher.","I’m from Texas."],"See you on Monday!","¡Nos vemos el lunes!"],
    ],
  },
  {
    id: "origin", title: "Países e idiomas", speaker: "Cam", topic: "be",
    check: ["I ___ from Peru.","am","is","are","Con I, be toma la forma am. También podés decir I’m."],
    setting: "En un intercambio de idiomas contás dónde naciste y dónde vivís ahora.",
    challenge: "Contá de qué país sos, dónde vivís y qué idiomas hablás. Preguntá lo mismo.",
    words: [["Country","País"],["City","Ciudad"],["Born","Nacido"],["Spanish","Español"],["A little","Un poco"]],
    phrase: ["I live in Miami.","Vivo en Miami."], casual: ["I’m new in town.","Recién llegué a la ciudad."],
    context: "New in town indica que todavía estás conociendo el lugar. Para precisar tu origen usá I’m from.", distractors: ["Soy de acá.","Vivo lejos de la ciudad."],
    lines: [
      ["Are you from Miami?","¿Sos de Miami?","No, I’m from Peru.","No, soy de Perú.","From señala origen.","from","Are you from this city?","¿Sos de esta ciudad?"],
      ["Where do you live now?","¿Dónde vivís ahora?","I live in Miami.","Vivo en Miami.","Usá in con ciudades.","in","Do you live nearby?","¿Vivís cerca?"],
      ["What languages do you speak?","¿Qué idiomas hablás?","Spanish and a little English.","Español y un poco de inglés.","A little expresa una cantidad pequeña.",["Every Friday.","My sister does."],"Do you speak English?","¿Hablás inglés?"],
      ["Is your family here too?","¿Tu familia también está acá?","No, they’re in Lima.","No, están en Lima.","They se refiere a las personas de la familia.",["I speak Spanish.","I’m twenty."],"Where are your parents?","¿Dónde están tus padres?"],
    ],
  },
  {
    id: "jobs", title: "Trabajo y estudios", speaker: "Rae", topic: "articles",
    check: ["My sister is ___ nurse.","a","an","the a","Nurse empieza con sonido de consonante. Para presentar su profesión usá a."],
    setting: "En una capacitación alguien te pregunta a qué te dedicás y dónde trabajás.",
    challenge: "Decí tu profesión o qué estudiás y describí un día de trabajo.",
    words: [["Nurse","Enfermero o enfermera"],["Engineer","Profesional de ingeniería"],["Teacher","Docente"],["Office","Oficina"],["Student","Estudiante"]],
    phrase: ["What do you do?","¿A qué te dedicás?"], casual: ["I’m off today.","Hoy tengo el día libre."],
    context: "Estar off significa que ese día no trabajás. Para decir que trabajás desde casa usá I work from home.", distractors: ["Estoy en la oficina.","Hoy trabajo hasta tarde."],
    lines: [
      ["Do you work or study?","¿Trabajás o estudiás?","I’m an engineer.","Soy ingeniero.","An va antes del sonido inicial de engineer.","an","What do you do for work?","¿En qué trabajás?"],
      ["Where do you work?","¿Dónde trabajás?","At a small company.","En una empresa chica.","Acompañá company con a.",["At eight.","On Tuesdays."],"Do you work at a school?","¿Trabajás en una escuela?"],
      ["Do you work from home?","¿Trabajás desde casa?","Yes, twice a week.","Sí, dos veces por semana.","Twice significa dos veces.","twice","How often do you go to the office?","¿Con qué frecuencia vas a la oficina?"],
      ["When do you finish?","¿Cuándo terminás?","At five in the afternoon.","A las cinco de la tarde.","Usá at para la hora.",["At the office.","I’m a student."],"What time do you leave work?","¿A qué hora salís del trabajo?"],
    ],
  },
  {
    id: "contact", title: "Teléfono y correo", speaker: "Dee", topic: "questions",
    check: ["___ is your email address?","What","Who","When","What pide un dato. Who pregunta por una persona y when por un momento."],
    setting: "Te registrás en un taller. Practicá con datos inventados y confirmá que se entendieron.",
    challenge: "Dictá un correo ficticio, corregí un número y preguntá cuándo empieza el taller.",
    words: [["Email address","Dirección de correo"],["At","Arroba"],["Dot","Punto"],["Dash","Guion"],["Zero","Cero"]],
    phrase: ["Could you repeat that?","¿Podrías repetirlo?"], casual: ["Drop me a line.","Mandame un mensaje."],
    context: "Drop me a line invita a escribir algo breve. En un trámite, Please email me es más directo.", distractors: ["Esperá en la fila.","Borrá ese número."],
    lines: [
      ["What’s your email address?","¿Cuál es tu correo?","Jo at example dot com.","Jo arroba example punto com.","Al dictar un correo decí at para la arroba.","at","Can I have your email?","¿Me das tu correo?"],
      ["Is that Joe with an E?","¿Es Joe con E?","No, just J-O.","No, solo J-O.","Just indica que solo hay dos letras.",["At seven.","I’m from Chicago."],"How do you spell your name?","¿Cómo se deletrea tu nombre?"],
      ["Does your number end in five?","¿Tu número termina en cinco?","No, it ends in nine.","No, termina en nueve.","Con it agregá s al verbo end.","ends","Is the last digit six?","¿El último dígito es seis?"],
      ["Any questions about the class?","¿Alguna pregunta sobre la clase?","When does it start?","¿Cuándo empieza?","When pregunta por un momento.","When","What would you like to know?","¿Qué te gustaría saber?"],
    ],
  },
  {
    id: "looks", title: "Describir a una persona", speaker: "Ari", topic: "adjectives",
    check: ["Elegí la descripción correcta de un abrigo azul.","a blue coat","a coat blue","a blues coat","El color va antes de coat y queda sin cambios."],
    setting: "Buscás a tu hermana en una estación. Describila para que un amigo la reconozca.",
    challenge: "Describí la estatura, el pelo y la ropa de una persona.",
    words: [["Tall","Alto"],["Short","Bajo o corto"],["Curly","Con rulos"],["Straight hair","Pelo lacio"],["Glasses","Anteojos"]],
    phrase: ["What does she look like?","¿Cómo es físicamente?"], casual: ["That’s her!","¡Es ella!"],
    context: "That’s her! identifica a alguien que acabás de ver. Para un varón se suele decir That’s him!", distractors: ["Es de ella.","¿Cómo se llama?"],
    lines: [
      ["Is your sister tall?","¿Tu hermana es alta?","Yes, she’s tall.","Sí, es alta.","Usá be con tall.","tall","Is your friend tall or short?","¿Tu amigo es alto o bajo?"],
      ["What color is her hair?","¿De qué color es su pelo?","She has brown hair.","Tiene pelo castaño.","Brown va antes de hair.",["She’s twenty.","She’s at home."],"Does she have blond hair?","¿Tiene pelo rubio?"],
      ["Does she wear glasses?","¿Usa anteojos?","Yes, she does.","Sí.","Respondé con does.","does","Does he wear a hat?","¿Usa sombrero?"],
      ["What’s she wearing?","¿Qué tiene puesto?","A blue coat.","Un abrigo azul.","El color va antes de la prenda.",["Long hair.","At the station."],"Is she wearing a jacket?","¿Lleva una campera?"],
    ],
  },
  {
    id: "owners", title: "¿De quién es?", speaker: "Kim", topic: "possessives",
    check: ["This is my jacket. It’s ___.","mine","my","me","Mine reemplaza a my jacket cuando ya se sabe de qué hablamos."],
    setting: "Al terminar una reunión familiar quedaron varios objetos en la mesa. Ayudá a devolverlos.",
    challenge: "Identificá un objeto propio y preguntá de quién son otros dos.",
    words: [["Whose","De quién"],["Mine","Mío"],["Yours","Tuyo"],["Ours","Nuestro"],["Theirs","De ellos"]],
    phrase: ["Is this yours?","¿Esto es tuyo?"], casual: ["My bad!","¡Fue culpa mía!"],
    context: "My bad reconoce un error menor entre conocidos, como agarrar la mochila equivocada. I’m sorry funciona en más contextos.", distractors: ["Es mi bolso.","No es mi problema."],
    lines: [
      ["Is this your jacket?","¿Esta es tu campera?","No, it’s my dad’s.","No, es de mi papá.","El final ’s en dad’s indica pertenencia.",["By bus.","He’s forty."],"Is that your bag?","¿Ese es tu bolso?"],
      ["Whose phone is this?","¿De quién es este teléfono?","It’s mine.","Es mío.","Mine se usa sin repetir phone.","mine","Whose keys are these?","¿De quién son estas llaves?"],
      ["Are those your sister’s shoes?","¿Esos zapatos son de tu hermana?","Yes, they’re hers.","Sí, son de ella.","Hers reemplaza a her shoes.","hers","Are those your brother’s books?","¿Esos libros son de tu hermano?"],
      ["Can you give her the shoes?","¿Podés darle los zapatos?","Sure, no problem.","Claro, no hay problema.","Sure expresa acuerdo.",["At my house.","They’re green."],"Can you take this to your dad?","¿Podés llevarle esto a tu papá?"],
    ],
  },

  {
    id: "rooms", title: "Recorrer una casa", speaker: "Bea", topic: "there",
    check: ["___ a yard behind the house?","Is there","Are there","There are","A yard es singular. Para preguntar por su existencia usá Is there."],
    setting: "Visitás una casa en alquiler. La dueña te pregunta qué ambientes necesitás.",
    challenge: "Preguntá si hay jardín, describí los ambientes y decidí si te sirve la casa.",
    words: [["Bedroom","Dormitorio"],["Bathroom","Baño"],["Kitchen","Cocina"],["Yard","Patio"],["Upstairs","Arriba"]],
    phrase: ["Is there a yard?","¿Hay patio?"], casual: ["Come on in!","¡Pasá!"],
    context: "Come on in invita a entrar de manera cálida. Podés responder con Thanks!",
    distractors: ["¡Esperá afuera!","¡Subí al auto!"],
    lines: [
      ["How many bedrooms do you need?","¿Cuántos dormitorios necesitás?","Two bedrooms, please.","Dos dormitorios, por favor.","Agregá s cuando hay dos.","bedrooms","How many rooms do you need?","¿Cuántas habitaciones necesitás?"],
      ["What else do you need?","¿Qué más necesitás?","Is there a yard?","¿Hay patio?","Para preguntar por un lugar, empezá con Is there.",["At nine.","It’s my sister."],"Do you have any questions?","¿Tenés alguna pregunta?"],
      ["Yes, there is. Are the bedrooms big enough?","Sí. ¿Los dormitorios son lo bastante grandes?","Yes, they are.","Sí, lo son.","They reemplaza a los dos dormitorios.","they","Are the bathrooms big enough?","¿Los baños son lo bastante grandes?"],
      ["Do you like the house?","¿Te gusta la casa?","Yes, it’s perfect!","Sí, ¡es perfecta!","Usá it para hablar de la casa.",["In the kitchen.","Two bathrooms."],"Do you like the apartment?","¿Te gusta el departamento?"],
    ],
  },
  {
    id: "furniture", title: "Amoblar el comedor", speaker: "Neil", topic: "plurals",
    check: ["We need four ___.","chairs","chair","chaires","El plural de chair se forma agregando solo una s."],
    setting: "Te mudaste y un vecino te ofrece muebles. Revisen juntos qué falta en el comedor.",
    challenge: "Nombrá dos muebles, pedí la cantidad que falta y explicá dónde ponerlos.",
    words: [["Table","Mesa"],["Chair","Silla"],["Shelf","Estante"],["Box","Caja"],["Window","Ventana"]],
    phrase: ["We need two chairs.","Necesitamos dos sillas."], casual: ["All set!","¡Todo listo!"],
    context: "All set indica que ya terminaste o tenés todo lo necesario.", distractors: ["Falta una silla.","No entra."],
    lines: [
      ["Do you have a table?","¿Tenés mesa?","Yes, I have one.","Sí, tengo una.","One evita repetir table.",["It’s Friday.","My first name."],"Do you have a desk?","¿Tenés escritorio?"],
      ["How many chairs do you need?","¿Cuántas sillas necesitás?","I need four chairs.","Necesito cuatro sillas.","Después de four va el plural.","chairs","How many lamps do you need?","¿Cuántas lámparas necesitás?"],
      ["Where should I put them?","¿Dónde las pongo?","By the window, please.","Junto a la ventana, por favor.","By indica cercanía.",["I’m twenty.","At six o’clock."],"Where do the chairs go?","¿Dónde van las sillas?"],
      ["What’s in those boxes?","¿Qué hay en esas cajas?","Two small shelves.","Dos estantes chicos.","El plural de shelf cambia f por ves.","shelves","What’s in the big box?","¿Qué hay en la caja grande?"],
    ],
  },
  {
    id: "hours", title: "Coordinar horarios", speaker: "Mia", topic: "auxiliary",
    check: ["What time ___ you start work?","do","does","are","Para preguntar por tu rutina con you, el auxiliar es do."],
    setting: "Una compañera quiere tomar un café con vos antes de trabajar. Busquen un horario posible.",
    challenge: "Preguntá a qué hora abre el café y acordá una hora para encontrarse.",
    words: [["Early","Temprano"],["Late","Tarde"],["Noon","Mediodía"],["Half past eight","Ocho y media"],["Before","Antes de"]],
    phrase: ["What time does it open?","¿A qué hora abre?"], casual: ["Eight works for me.","Las ocho me vienen bien."],
    context: "Works for me sirve para aceptar una propuesta de horario o lugar.", distractors: ["Trabajo ocho horas.","Son las ocho."],
    lines: [
      ["What time do you start work?","¿A qué hora empezás a trabajar?","I start at nine.","Empiezo a las nueve.","At introduce la hora exacta.","at","What time do you start class?","¿A qué hora empezás la clase?"],
      ["Coffee before work?","¿Un café antes del trabajo?","Sure! What time does the café open?","¡Dale! ¿A qué hora abre el café?","Con the café usá does y el verbo en su forma base.","does","Breakfast before class?","¿Desayunamos antes de clase?"],
      ["It opens at seven. How about eight?","Abre a las siete. ¿Qué tal a las ocho?","Eight works for me.","Las ocho me vienen bien.","Repetí el horario para confirmarlo.",["My last name is Lee.","By bus."],"Can we meet at eight thirty?","¿Podemos vernos a las ocho y media?"],
      ["Do you work on Saturdays too?","¿También trabajás los sábados?","No, I don’t.","No.","Respondé con el auxiliar de la pregunta.",["It’s blue.","Ten dollars."],"Do you work on Sundays?","¿Trabajás los domingos?"],
    ],
  },
  {
    id: "frequency", title: "Contar tus hábitos", speaker: "Lee", topic: "present",
    check: ["My dad ___ dinner on Sundays.","cooks","cook","cooking","My dad equivale a he. En presente simple afirmativo, cook pasa a cooks."],
    setting: "Charlás con un amigo sobre cómo se organizan durante la semana.",
    challenge: "Contá qué hacés siempre, qué hacés a veces y qué hace otra persona los domingos.",
    words: [["Always","Siempre"],["Usually","Generalmente"],["Sometimes","A veces"],["Never","Nunca"],["Twice a week","Dos veces por semana"]],
    phrase: ["How often do you cook?","¿Con qué frecuencia cocinás?"], casual: ["Every now and then.","De vez en cuando."],
    context: "Every now and then expresa una frecuencia baja sin indicar un número exacto.", distractors: ["Cada mañana.","Nunca más."],
    lines: [
      ["Do you cook at home?","¿Cocinás en casa?","I usually cook at home.","Generalmente cocino en casa.","Usually suele ir antes del verbo principal.","usually","Do you eat at home?","¿Comés en casa?"],
      ["How often do you eat out?","¿Con qué frecuencia comés afuera?","Twice a week.","Dos veces por semana.","Una vez es once y dos veces es twice.",["At the door.","My brother is tall."],"How often do you order pizza?","¿Cada cuánto pedís pizza?"],
      ["Who cooks on Sundays?","¿Quién cocina los domingos?","My dad cooks on Sundays.","Mi papá cocina los domingos.","Dad equivale a he. Agregá s al verbo.","cooks","Who makes breakfast on Saturdays?","¿Quién prepara el desayuno los sábados?"],
      ["Do you ever skip breakfast?","¿Alguna vez te salteás el desayuno?","No, never.","No, nunca.","Never ya expresa la negación.",["In my bag.","Two eggs, please."],"Do you ever eat breakfast in bed?","¿Alguna vez desayunás en la cama?"],
    ],
  },
  {
    id: "menu", title: "Almorzar en un restaurante", speaker: "Rae", topic: "countable",
    check: ["¿Cómo pedís dos tazones de sopa?","Two bowls of soup","Two bowl of soup","Two soups of bowl","Contá los tazones. Bowls está en plural y soup queda en singular."],
    setting: "Estás mirando el menú del día. El mozo te ofrece una entrada, un plato y una bebida.",
    challenge: "Pedí un plato, elegí una guarnición y pedí la cuenta.",
    words: [["Soup","Sopa"],["Rice","Arroz"],["Chicken","Pollo"],["Salad","Ensalada"],["Check","Cuenta"]],
    phrase: ["Can we get the check, please?","¿Nos trae la cuenta, por favor?"], casual: ["I’m good, thanks.","Así estoy bien, gracias."],
    context: "Si te ofrecen algo más, I’m good, thanks sirve para rechazarlo con amabilidad.", distractors: ["Quiero otra porción.","¡Qué rico!"],
    lines: [
      ["Would you like some soup?","¿Querés un poco de sopa?","Yes, a small bowl, please.","Sí, un tazón chico, por favor.","Podés contar los recipientes de sopa.","bowl","Would you like some salad?","¿Querés ensalada?"],
      ["What would you like for lunch?","¿Qué querés para almorzar?","I’d like the chicken, please.","Quisiera el pollo, por favor.","The señala un plato del menú.",["At my desk.","On Friday."],"What would you like to eat?","¿Qué te gustaría comer?"],
      ["Rice or fries?","¿Arroz o papas fritas?","Some rice, please.","Un poco de arroz, por favor.","Some sirve para una cantidad sin especificar.","Some","Rice or salad?","¿Arroz o ensalada?"],
      ["Anything else?","¿Algo más?","Just the check, please.","Solo la cuenta, por favor.","En Estados Unidos se suele pedir the check.",["At noon.","My name is Alex."],"Would you like dessert?","¿Querés postre?"],
    ],
  },
  {
    id: "groceries", title: "Hacer las compras", speaker: "Eli", topic: "quantities",
    check: ["How ___ milk do we need?","much","many","any","La leche se mide. Usá how much con milk y how many si contás botellas."],
    setting: "Estás en el supermercado y te llaman desde casa para completar la lista.",
    challenge: "Averiguá qué queda en casa y confirmá cantidades de fruta y leche.",
    words: [["Milk","Leche"],["Eggs","Huevos"],["Loaf of bread","Pan entero"],["Apples","Manzanas"],["Shopping list","Lista de compras"]],
    phrase: ["Do we have any milk?","¿Nos queda leche?"], casual: ["We’re out of eggs.","Nos quedamos sin huevos."],
    context: "Be out of algo significa que se terminó y hace falta reponerlo.", distractors: ["Sobran huevos.","No comemos huevos."],
    lines: [
      ["I’m checking the fridge. What’s on your list?","Estoy mirando la heladera. ¿Qué tenés en la lista?","Do we have any milk?","¿Nos queda leche?","Any es habitual al preguntar si queda algo.","any","I’m at home. What do you need?","Estoy en casa. ¿Qué necesitás?"],
      ["Just a little. Can you buy some?","Solo un poco. ¿Podés comprar más?","Sure. How much do we need?","Claro. ¿Cuánta necesitamos?","Usá how much para leche.","much","We need more rice. Can you get some?","Necesitamos más arroz. ¿Podés comprar?"],
      ["One liter. We need apples too.","Un litro. También necesitamos manzanas.","How many apples?","¿Cuántas manzanas?","How many va con plurales contables.",["How old are you?","Where’s my key?"],"We need bananas too.","También necesitamos bananas."],
      ["Six, please. Do you have a bag?","Seis, por favor. ¿Tenés una bolsa?","Yes, I have one.","Sí, tengo una.","One reemplaza al sustantivo bag.",["She’s a doctor.","In the morning."],"Do you have a shopping cart?","¿Tenés un carrito?"],
    ],
  },
  {
    id: "places", title: "Ubicar lugares en el barrio", speaker: "Dev", topic: "prepositions",
    check: ["The pharmacy opens ___ eight.","at","on","in","At introduce una hora exacta."],
    setting: "Un turista busca un banco y una farmacia en tu barrio. Usá la plaza como referencia.",
    challenge: "Indicá dónde están dos lugares y a qué hora abre uno de ellos.",
    words: [["Bank","Banco"],["Pharmacy","Farmacia"],["Square","Plaza"],["Next to","Al lado de"],["Across from","Enfrente de"]],
    phrase: ["It’s next to the bank.","Está al lado del banco."], casual: ["It’s just around the corner.","Está a la vuelta."],
    context: "Just around the corner indica que falta muy poco para llegar.", distractors: ["Queda lejos.","Está cerrado."],
    lines: [
      ["Where’s the bank?","¿Dónde está el banco?","It’s across from the square.","Está enfrente de la plaza.","Across from ubica algo del otro lado.","across","Where’s the library?","¿Dónde está la biblioteca?"],
      ["Is there a pharmacy nearby?","¿Hay una farmacia cerca?","Yes, next to the bank.","Sí, al lado del banco.","Next to introduce el lugar de referencia.",["Only on Mondays.","She’s my sister."],"Is there a store near here?","¿Hay un negocio por acá?"],
      ["What time does it open?","¿A qué hora abre?","It opens at eight.","Abre a las ocho.","Usá at antes de una hora.","at","What time does the bank close?","¿A qué hora cierra el banco?"],
      ["Can I walk there?","¿Puedo ir caminando?","Sure, it’s just around the corner.","Claro, está a la vuelta.","Sure confirma que se puede.",["My favorite color is red.","Three tickets."],"Is it close?","¿Queda cerca?"],
    ],
  },
  {
    id: "transit", title: "Viajar en colectivo", speaker: "Kim", topic: "questions",
    check: ["___ does the bus leave? — At six.","When","Where","Why","At six responde a una pregunta de tiempo."],
    setting: "Estás en una terminal y necesitás llegar al centro. Consultá el recorrido antes de subir.",
    challenge: "Preguntá qué colectivo tomar, cuándo sale y cómo pagar.",
    words: [["Bus stop","Parada de colectivo"],["Downtown","Centro"],["Fare","Pasaje"],["Cash","Efectivo"],["Ticket","Boleto"]],
    phrase: ["Does this bus go downtown?","¿Este colectivo va al centro?"], casual: ["Hop on!","¡Subí!"],
    context: "Hop on es una invitación informal a subir a un medio de transporte.", distractors: ["¡Bajá acá!","¡Esperá un rato!"],
    lines: [
      ["Where are you going?","¿Adónde vas?","I’m going downtown.","Voy al centro.","Downtown puede ir directamente después de going.","downtown","Where are you headed?","¿Hacia dónde vas?"],
      ["Take the number five.","Tomá el cinco.","When does it leave?","¿Cuándo sale?","When pregunta por el momento de salida.",["Who is your teacher?","What color are your shoes?"],"You need the number ten.","Tenés que tomar el diez."],
      ["In ten minutes. Do you have a ticket?","En diez minutos. ¿Tenés boleto?","No. How much is it?","No. ¿Cuánto cuesta?","How much pregunta por el precio.","much","The next bus leaves at six. Do you need a ticket?","El próximo colectivo sale a las seis. ¿Necesitás boleto?"],
      ["It’s two dollars.","Son dos dólares.","Can I pay in cash?","¿Puedo pagar en efectivo?","La expresión fija es in cash.",["She lives here.","I’m a student."],"That’s three dollars for the ride.","Son tres dólares por el viaje."],
    ],
  },
  {
    id: "colors", title: "Elegir ropa y colores", speaker: "Pat", topic: "pointing",
    check: ["Tenés los zapatos en la mano. “Can I try ___ shoes on?”","these","this","that","Shoes es plural y está cerca, así que usá these."],
    setting: "En una tienda comparás ropa que tenés en la mano con prendas que están en la vidriera.",
    challenge: "Señalá una prenda cercana y otra lejana y pedí probarte una de ellas.",
    words: [["Shirt","Camisa"],["Jacket","Campera"],["Shoes","Zapatos"],["Dark blue","Azul oscuro"],["Light green","Verde claro"]],
    phrase: ["Can I try this on?","¿Puedo probarme esto?"], casual: ["It’s not my thing.","No es lo mío."],
    context: "It’s not my thing expresa una preferencia personal cuando un estilo no te convence.", distractors: ["Me queda perfecto.","Ya lo pagué."],
    lines: [
      ["Which shirt do you like?","¿Qué camisa te gusta?","This blue one here.","Esta azul de acá.","This señala algo singular y cercano.","This","Which jacket do you prefer?","¿Qué campera preferís?"],
      ["Do you like these shoes too?","¿También te gustan estos zapatos?","I prefer those over there.","Prefiero aquellos de allá.","Those indica varios objetos lejanos.","those","Do you like these boots?","¿Te gustan estas botas?"],
      ["What color do you want?","¿Qué color querés?","Dark blue, please.","Azul oscuro, por favor.","Dark va antes del color.",["Medium, please.","Nine o’clock."],"What’s your favorite color?","¿Cuál es tu color preferido?"],
      ["Here’s a blue pair. Anything else?","Acá tenés un par azul. ¿Algo más?","Can I try these on?","¿Me puedo probar estos?","These se refiere a los zapatos que tenés cerca.",["My name is Joe.","We live in Miami."],"Here are the shoes. Can I help with anything else?","Acá tenés los zapatos. ¿Te ayudo con algo más?"],
    ],
  },
  {
    id: "prices", title: "Preguntar precios y pagar", speaker: "Sam", topic: "quantities",
    check: ["How ___ is this mug?","much","many","some","How much pregunta por el precio, incluso cuando la taza es un objeto contable."],
    setting: "En una feria querés comprar dos regalos y tenés un presupuesto de veinte dólares.",
    challenge: "Consultá dos precios, pedí el total y elegí cómo pagar.",
    words: [["Price","Precio"],["Gift","Regalo"],["Cheap","Barato"],["Expensive","Caro"],["Change","Vuelto"]],
    phrase: ["How much is that in total?","¿Cuánto es en total?"], casual: ["That’s a steal!","¡Es una ganga!"],
    context: "En una compra, a steal es algo que te parece muy barato para lo que vale.", distractors: ["¡Qué caro!","¡No hay más!"],
    lines: [
      ["Can I help you find a gift?","¿Te ayudo a buscar un regalo?","How much is this mug?","¿Cuánto cuesta esta taza?","Para pedir un precio usá how much.","much","Are you looking for a gift?","¿Estás buscando un regalo?"],
      ["Five dollars. Do you like the bags?","Cinco dólares. ¿Te gustan los bolsos?","Yes. How much are they?","Sí. ¿Cuánto cuestan?","Bags es plural, por eso va are.","are","Do you like these hats?","¿Te gustan estos sombreros?"],
      ["Ten dollars each. What would you like?","Diez dólares cada uno. ¿Qué te gustaría llevar?","One mug and one bag, please.","Una taza y un bolso, por favor.","Each indica el precio por unidad.",["Behind the door.","I’m fine, thanks for asking."],"Which gifts would you like?","¿Qué regalos querés llevar?"],
      ["That’s fifteen dollars. Cash or card?","Son quince dólares. ¿Efectivo o tarjeta?","By card, please.","Con tarjeta, por favor.","Usá by card o in cash.",["On Tuesdays.","For my dad."],"How would you like to pay?","¿Cómo preferís pagar?"],
    ],
  },
  {
    id: "sports", title: "Hablar de deportes y habilidades", speaker: "Jess", topic: "can",
    check: ["My friend can ___ fast.","swim","swims","to swim","Can se combina con el verbo base, también cuando hablás de otra persona."],
    setting: "En un club te invitan a una actividad para principiantes. Contá qué sabés hacer.",
    challenge: "Explicá qué deporte podés practicar, mencioná una limitación e invitá a alguien.",
    words: [["Swim","Nadar"],["Run","Correr"],["Ride a bike","Andar en bici"],["Team","Equipo"],["Beginner","Principiante"]],
    phrase: ["Can you swim?","¿Sabés nadar?"], casual: ["I’m in!","¡Me sumo!"],
    context: "I’m in se usa para aceptar una invitación a participar de un plan.", distractors: ["Estoy cansado.","Paso esta vez."],
    lines: [
      ["Can you swim?","¿Sabés nadar?","Yes, I can.","Sí, sé.","Repetí can para responder brevemente.","can","Can you ride a bike?","¿Sabés andar en bici?"],
      ["Can you swim fast?","¿Podés nadar rápido?","No, I’m a beginner.","No, soy principiante.","A beginner describe a alguien que está empezando.",["It’s on the table.","At the bank."],"Can you run fast?","¿Podés correr rápido?"],
      ["What else can you do?","¿Qué más sabés hacer?","I can play tennis.","Sé jugar al tenis.","Después de can va el verbo sin to.","play","What sports can you play?","¿Qué deportes sabés practicar?"],
      ["Want to join our team?","¿Querés sumarte al equipo?","Sure, I’m in!","¡Claro, me sumo!","Want to es una forma informal de empezar una invitación.",["It’s yellow.","Under the chair."],"Want to play on Saturday?","¿Querés jugar el sábado?"],
    ],
  },
  {
    id: "airport", title: "Hacer el check-in en el aeropuerto", speaker: "Dana", topic: "requests",
    check: ["Pedí permiso para sentarte. “___ sit here?”","Can I","I can","Do I can","Can antes de I abre una pregunta para pedir permiso."],
    setting: "Llegás al mostrador del aeropuerto. Prepará tu documento y pedí un asiento.",
    challenge: "Entregá el pasaporte, pedí un asiento y confirmá la puerta de embarque.",
    words: [["Passport","Pasaporte"],["Boarding pass","Tarjeta de embarque"],["Gate","Puerta de embarque"],["Seat","Asiento"],["Flight","Vuelo"]],
    phrase: ["Can I have a window seat?","¿Me da un asiento junto a la ventana?"], casual: ["You’re good to go.","Ya podés pasar."],
    context: "Después de un trámite, you’re good to go indica que ya está todo listo para seguir.", distractors: ["Llegaste tarde.","Tu vuelo se canceló."],
    lines: [
      ["Can I see your passport, please?","¿Me muestra el pasaporte, por favor?","Sure, here you are.","Claro, acá tiene.","Here you are acompaña la entrega de algo.",["At seven.","My flight is long."],"Can I see your boarding pass?","¿Me muestra la tarjeta de embarque?"],
      ["Are you checking any bags?","¿Vas a despachar equipaje?","Yes, one bag.","Sí, una valija.","Después de one usá el singular.","bag","How many bags are you checking?","¿Cuántas valijas vas a despachar?"],
      ["Where would you like to sit?","¿Dónde te gustaría sentarte?","Can I have a window seat?","¿Me da un asiento junto a la ventana?","Can I have introduce un pedido cortés.","have","Window or aisle?","¿Ventana o pasillo?"],
      ["Here’s your boarding pass. Any questions?","Acá tiene su tarjeta de embarque. ¿Alguna pregunta?","Which gate is it?","¿Qué puerta es?","Which pide identificar una entre varias opciones.",["I like music.","My brother is tall."],"Your flight leaves at ten. Anything else?","Tu vuelo sale a las diez. ¿Algo más?"],
    ],
  },
];
export const additional = scenarios.map(build);
