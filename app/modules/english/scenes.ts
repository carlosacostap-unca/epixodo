import type { Lesson } from "./course";

export type Scene = { task: string; prompt: string; translation: string };

const scenes: Record<string, [string, string, string][]> = {
  hello: [
    ["Estás en una clase de cocina. Presentate con tu nombre y saludá a tu compañero.", "Hi, I’m your cooking partner. What’s your name?", "Hola, vamos a cocinar juntos. ¿Cómo te llamás?"],
    ["En un intercambio de idiomas, contá de qué ciudad sos.", "What city are you from?", "¿De qué ciudad sos?"],
    ["En una fiesta, contá en qué trabajás o qué estudiás.", "Do you work or study?", "¿Trabajás o estudiás?"],
    ["Tu clase terminó. Despedite hasta el viernes.", "That’s it for today. Our next class is Friday.", "Terminamos por hoy. La próxima clase es el viernes."],
  ],
  coffee: [
    ["En una panadería, pedí un té con cortesía.", "Welcome! What would you like to drink?", "¡Bienvenido! ¿Qué te gustaría tomar?"],
    ["Estás en una heladería. Pedí un helado chico.", "What size ice cream would you like?", "¿De qué tamaño querés el helado?"],
    ["En un local de sándwiches, pedí tu comida para llevar.", "Will you be eating here?", "¿Vas a comer acá?"],
    ["En una librería, preguntá si podés pagar con tarjeta.", "That’s twelve dollars for the book.", "Son doce dólares por el libro."],
  ],
  directions: [
    ["Estás en una plaza. Preguntá por el museo más cercano.", "Hi! Are you looking for something?", "¡Hola! ¿Estás buscando algo?"],
    ["Preguntá si la parada de colectivo queda lejos.", "You can take the bus to the beach.", "Podés tomar el colectivo para ir a la playa."],
    ["Confirmá en qué dirección tenés que doblar en el semáforo.", "Turn right at the traffic lights.", "Doblá a la derecha en el semáforo."],
    ["Agradecé la ayuda de la persona que encontró tu valija.", "I found your suitcase by the door.", "Encontré tu valija junto a la puerta."],
  ],
  plans: [
    ["Proponé ver a tu amigo después del trabajo.", "When are you free today?", "¿Cuándo estás libre hoy?"],
    ["Aceptá con entusiasmo una invitación a cenar.", "Would you like to have dinner with us?", "¿Te gustaría cenar con nosotros?"],
    ["Confirmá que las ocho te viene bien para desayunar.", "Can we meet at eight for breakfast?", "¿Podemos vernos a las ocho para desayunar?"],
    ["Proponé encontrarse en la estación antes del recital.", "Where should we meet before the concert?", "¿Dónde nos encontramos antes del recital?"],
  ],
  hotel: [
    ["En un restaurante, indicá a nombre de quién está la reserva.", "Did you book a table?", "¿Reservaste una mesa?"],
    ["Contá que vas a visitar la ciudad durante tres días.", "How long will you be in town?", "¿Cuánto tiempo vas a estar en la ciudad?"],
    ["En un hotel, preguntá a qué hora abre la piscina.", "You can use the pool tomorrow.", "Mañana podés usar la piscina."],
    ["En un café, pedí la contraseña del wifi.", "We have free Wi-Fi here.", "Acá tenemos wifi gratis."],
  ],
  shop: [
    ["En un negocio de deportes, pedí ayuda para encontrar zapatillas.", "Hi! Can I help you find anything?", "¡Hola! ¿Te ayudo a encontrar algo?"],
    ["Preguntá si podés probarte un sombrero.", "Do you like this hat?", "¿Te gusta este sombrero?"],
    ["Pedí una remera en talle grande.", "What size T-shirt would you like?", "¿Qué talle de remera querés?"],
    ["Estás en un mercado. Preguntá cuánto cuesta una mochila.", "This backpack is on sale today.", "Esta mochila está en oferta hoy."],
  ],
};

export function sceneFor(lesson: Lesson, index: number): Scene {
  const scene = lesson.turns[index].scene;
  if (scene) return scene;
  const [task, prompt, translation] = scenes[lesson.id][index];
  return { task, prompt, translation };
}
