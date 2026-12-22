import { additional } from "./additional";

type Word = [english: string, meaning: string];
type Group = { topic: string; tip: string; words: Word[] };

export const vocabulary: Record<string, Group[]> = {
  ...Object.fromEntries(additional.map(item => [item.id, [
    { topic: item.title, tip: item.unit.grammar.pitfall, words: item.words },
  ]])),
  hello: [
    { topic: "Saludos y despedidas", tip: "Good evening es un saludo. Good night se usa al despedirse por la noche.", words: [
      ["Good morning", "Buen día"], ["Good afternoon", "Buenas tardes"], ["Good evening", "Buenas noches, al llegar"],
      ["Good night", "Buenas noches, al irte"], ["Nice to meet you", "Mucho gusto"], ["See you later", "Hasta luego"],
    ] },
    { topic: "Personas y verbo be", tip: "You sirve para vos y para ustedes. El pronombre I siempre se escribe con mayúscula.", words: [
      ["I am", "Yo soy o estoy"], ["You are", "Vos sos o estás"], ["He is", "Él es o está"], ["She is", "Ella es o está"],
      ["It is", "Es o está, para cosas o animales"], ["We are", "Somos o estamos"], ["They are", "Son o están"],
    ] },
  ],
  details: [
    { topic: "El alfabeto", tip: "Escuchá los grupos de letras. En inglés americano la última letra se llama zee. Probá deletrear tu nombre.", words: [
      ["A, B, C, D, E", "De la A a la E"], ["F, G, H, I, J", "De la F a la J"], ["K, L, M, N, O", "De la K a la O"],
      ["P, Q, R, S, T", "De la P a la T"], ["U, V, W, X, Y, Z", "De la U a la Z"], ["At", "Arroba en un correo"], ["Dot", "Punto en un correo"],
    ] },
    { topic: "Números y edades", tip: "En thirteen se marca el final. En thirty se marca el comienzo. Con las decenas agregá la unidad, por ejemplo twenty-one.", words: [
      ["Zero, one, two, three, four, five", "0, 1, 2, 3, 4, 5"], ["Six, seven, eight, nine, ten", "6, 7, 8, 9, 10"],
      ["Eleven, twelve, thirteen, fourteen, fifteen", "11, 12, 13, 14, 15"], ["Sixteen, seventeen, eighteen, nineteen, twenty", "16, 17, 18, 19, 20"],
      ["Thirty, forty, fifty, sixty", "30, 40, 50, 60"], ["Seventy, eighty, ninety, one hundred", "70, 80, 90, 100"],
    ] },
  ],
  family: [
    { topic: "Personas y posesión", tip: "Usá his si algo es de él y her si es de ella. Con un nombre propio podés agregar ’s para indicar de quién hablás.", words: [
      ["My parents", "Mis padres"], ["Your children", "Tus hijos"], ["His sister", "La hermana de él"],
      ["Her brother", "El hermano de ella"], ["Our grandparents", "Nuestros abuelos"], ["Their daughter", "La hija de ellos"], ["Ben’s son", "El hijo de Ben"],
    ] },
  ],
  routine: [
    { topic: "Los días y la hora", tip: "Usá at con las horas, on con los días e in con las partes del día, salvo at night.", words: [
      ["Monday, Tuesday, Wednesday", "Lunes, martes, miércoles"], ["Thursday, Friday", "Jueves, viernes"], ["Saturday, Sunday", "Sábado, domingo"],
      ["At noon", "Al mediodía"], ["In the morning", "Por la mañana"], ["At night", "De noche"], ["A quarter past six", "Las seis y cuarto"], ["A quarter to seven", "Las siete menos cuarto"],
    ] },
    { topic: "Frecuencia", tip: "Antes de un verbo de acción decí I usually walk. Con be, la frecuencia va después, como en I’m always busy.", words: [
      ["Always", "Siempre"], ["Usually", "Generalmente"], ["Sometimes", "A veces"], ["Never", "Nunca"], ["Twice a week", "Dos veces por semana"],
    ] },
  ],
  likes: [
    { topic: "Actividades y gustos", tip: "Para hablar de lo que no te gusta podés decir I don’t like y usar la actividad terminada en -ing.", words: [
      ["Playing bass", "Tocar el bajo"], ["Listening to music", "Escuchar música"], ["Watching movies", "Ver películas"],
      ["Swimming", "Nadar"], ["Reading", "Leer"], ["Cooking", "Cocinar"], ["Playing soccer", "Jugar al fútbol"],
    ] },
  ],
  home: [
    { topic: "Habitaciones y objetos", tip: "Para nombrar una cosa por primera vez usá a o an, según el sonido que sigue. Para volver a nombrarla usá the.", words: [
      ["A kitchen", "Una cocina"], ["An apartment", "Un departamento"], ["The living room", "La sala de estar"],
      ["The bathroom", "El baño"], ["A bedroom", "Un dormitorio"], ["On the shelf", "En el estante"], ["Under the bed", "Debajo de la cama"],
    ] },
  ],
  coffee: [
    { topic: "Comidas y bebidas", tip: "Para cosas que no contás por unidad, como el agua, podés usar some o nombrar un recipiente.", words: [
      ["Some water", "Un poco de agua"], ["A cup of tea", "Una taza de té"], ["A glass of milk", "Un vaso de leche"],
      ["A sandwich", "Un sándwich"], ["An apple", "Una manzana"], ["Breakfast", "Desayuno"], ["Lunch", "Almuerzo"], ["Dinner", "Cena"],
    ] },
  ],
  shop: [
    { topic: "Talles, colores y precios", tip: "Para señalar algo cercano usá this o these. Para algo más lejano, that o those. El color va antes de la prenda.", words: [
      ["This blue shirt", "Esta camisa azul"], ["That red jacket", "Aquella campera roja"], ["These black pants", "Estos pantalones negros"],
      ["Those white shoes", "Aquellos zapatos blancos"], ["Small, medium, large", "Chico, mediano, grande"], ["Five dollars and fifty cents", "Cinco dólares con cincuenta centavos"],
    ] },
  ],
  directions: [
    { topic: "Ubicación y transporte", tip: "Left y right indican hacia dónde doblar. En una dirección, block significa cuadra.", words: [
      ["Straight ahead", "Todo derecho"], ["Turn left", "Doblá a la izquierda"], ["Turn right", "Doblá a la derecha"],
      ["Across from the park", "Enfrente del parque"], ["Between the bank and the café", "Entre el banco y el café"], ["Bus stop", "Parada de colectivo"], ["Train station", "Estación de tren"],
    ] },
  ],
  plans: [
    { topic: "Meses y fechas", tip: "En inglés americano suele ir primero el mes y después el día. Usá in con un mes y on con una fecha.", words: [
      ["January, February, March", "Enero, febrero, marzo"], ["April, May, June", "Abril, mayo, junio"], ["July, August, September", "Julio, agosto, septiembre"],
      ["October, November, December", "Octubre, noviembre, diciembre"], ["On May first", "El primero de mayo"], ["On June second", "El dos de junio"], ["On July third", "El tres de julio"],
    ] },
  ],
  hotel: [
    { topic: "Recepción y documentos", tip: "En un formulario, first name es el nombre y last name el apellido. Usá datos inventados para practicar.", words: [
      ["Reservation", "Reserva"], ["Passport", "Pasaporte"], ["Home address", "Domicilio"], ["Room number", "Número de habitación"],
      ["Key card", "Tarjeta de acceso"], ["Check-in", "Registro de entrada"], ["Check-out", "Salida del hotel"],
    ] },
  ],
  help: [
    { topic: "Clima, sensaciones y necesidades", tip: "Con I’m expresás cómo te sentís. Con I need podés pedir algo concreto.", words: [
      ["It’s sunny", "Está soleado"], ["It’s windy", "Hay viento"], ["It’s hot", "Hace calor"], ["I’m cold", "Tengo frío"],
      ["I’m thirsty", "Tengo sed"], ["I’m lost", "Estoy perdido"], ["I need help", "Necesito ayuda"], ["I need a doctor", "Necesito un médico"],
    ] },
  ],
};
