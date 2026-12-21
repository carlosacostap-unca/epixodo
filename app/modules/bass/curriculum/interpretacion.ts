import { study, type Level, type Lesson } from "./model";

type Part = [string, string];
const join = (...parts: Part[]) => parts.map(([,pattern]) => pattern).join(" | ");

function piece(parts: Part[], lesson: Lesson): Lesson {
  let first = 0;
  const sections = parts.map(([name,pattern]) => {
    const start = first;
    first += pattern.split("|").length;
    return { name, first:start, last:first-1 };
  });
  return { ...lesson, sections };
}

const verse: Part = ["A · Estrofa", "!40 32 22 - | 33 22 25 22 | !43 35 25 - | 20 24 12 24"];
const refrain: Part = ["B · Estribillo", "!33 33 25 25 15 ~ 25 - | !43 43 35 35 25 ~ 35 - | 20 12 17 12 | 40:12 -:4"];
const bridge: Part = ["Puente", "30 33 22 33 | 33 25 15 25"];
const end: Part = ["Cierre", "20 24 12 20 | !40:12 -:4"];
const camino = [verse, refrain, bridge, end];

const intro: Part = ["Entrada", "30 - 22 - | 30 33 20 22"];
const call: Part = ["A · Llamada", "!30 30 - 33 ~ 20 22 - | 23 23 15 - | !33 33 - 22 ~ 25 15 - | 25 17 14 -"];
const answer: Part = ["B · Respuesta", "12 25 22 33 | 23:6 15:2 12:8 | 33 22 25 15 | 25:6 17:2 14:4 -:4"];
const coda: Part = ["Coda", "!30:1 30:1 33:2 20:4 22:4 25:4 | 22 20 33 - | 30 22 12 22 | !30:12 -:4"];
const rio = [intro, call, answer, call, coda];

export const interpretacion: Level = {
  id:"interpretacion", title:"Interpretación",
  units: [
    { title:"Camino de sal", lessons:[
      study("camino-estrofa", "Camino · La estrofa", 68, join(verse),
        "Sostené los cuatro acordes de la primera sección.",
        "La estrofa A instala el movimiento de Em C G D. El bajo deja aire al final de Em y G.",
        "Escuchá la estrofa con el clic. Tocá solo Mi, Do, Sol y Re al comienzo de cada compás.",
        "Aislá el salto de quinta a octava con índice en el dos y meñique en el cinco.",
        "Acentuá el uno de las filas impares y cortá en su cuatro.",
        "Ensayá A en bucle y cantá el acorde siguiente durante cada corte.",
        "Toco tres estrofas con los cuatro cambios y dos pausas por vuelta."),
      study("camino-estribillo", "Camino · El estribillo", 72, join(refrain),
        "Hacé crecer la densidad al entrar en B.",
        "La sección B duplica ataques en Do y Sol y se abre en negras sobre Re.",
        "Aplaudí las cuatro primeras corcheas y tarareá la nota larga que sigue. Repetí el ritmo en Sol.",
        "Alterná índice y medio para las corcheas y trasladá el meñique para las octavas.",
        "Acentuá los dos primeros unos. Contá cuatro corcheas, una negra y una corchea con pausa en cada fila inicial.",
        "Pasá de las corcheas al Re en negras y dejá tres tiempos al Mi final.",
        "Repito B dos veces sin acelerar en los pares ni acortar el Mi."),
      study("camino-puente", "Camino · Del puente al cierre", 72, join(bridge,end),
        "Resolvé el paso de La menor y Do hacia Re y Mi.",
        "El puente conecta secciones con material diferente. Acá prepara el cierre con un arpegio menor.",
        "Ubicá La, Do, Re y Mi. Tocá una vez cada raíz y dejá sonar la última durante tres clics.",
        "Usá medio en Do e índice en Mi. Prepará anular en Fa♯ para entrar al cierre.",
        "Tocá tres compases de negras y un Mi acentuado de tres pulsos con uno de silencio.",
        "Repetí la unión de los compases dos y tres y luego sumá el final.",
        "Paso de Do a Re sin pausa y apago Mi sobre el último cuatro."),
      piece(camino, study("camino-de-sal", "Camino de sal", 76, join(...camino),
        "Interpretá una pieza original de doce compases.",
        "La forma es A, B, puente y cierre. Las corcheas distinguen el estribillo de la estrofa.",
        "Escuchá la obra completa sin tocar. Decí estrofa, estribillo, puente y cierre en cada cambio.",
        "Ensayá el paso de Fa♯ con anular a Do con medio entre los compases cuatro y cinco.",
        "Contá cuatro compases de A, cuatro de B, dos de puente y dos de cierre.",
        "Repetí 4–5 y 8–9. Elegí la pieza completa, desactivá la repetición y tocá hasta el silencio final.",
        "Toco doce compases a 76 BPM con tres transiciones y un corte final preciso.")),
    ] },
    { title:"Río de vuelta", lessons:[
      study("rio-llamada", "Río · Entrada y llamada", 66, join(intro,call),
        "Presentá el motivo de La y cruzá dos síncopas.",
        "La entrada anticipa las notas de la llamada A. Los apoyos de Am F C G llegan después de dos compases.",
        "Cantá los dos primeros compases y marcá con el pie dónde entra el primer acento de la llamada.",
        "Alterná índice y medio en las repeticiones y dejá medio en Do durante la primera síncopa.",
        "Contá dos filas de entrada. En tres y cinco sostené la y de dos sobre el tres.",
        "Aislá 2–3 y uní los seis compases, acentuando los inicios de Am y C.",
        "Hago dos entradas completas sin reatacar en ninguna síncopa."),
      study("rio-respuesta", "Río · La respuesta", 68, join(answer),
        "Respondé desde La agudo y aterrizá a tiempo en Sol.",
        "La respuesta B comienza más arriba y combina negras con notas de tres corcheas.",
        "Compará La en la primera cuerda con La al aire. Escuchá la bajada de la respuesta y cantala desde el agudo.",
        "Pisá La agudo con índice. Llevá el meñique al cinco para Sol y Do y desplazá la mano para Re.",
        "En las filas dos y cuatro tocá en uno, en la y de dos y en tres. Cortá el cuatro final.",
        "Alterná la respuesta cantada y tocada sin dejar de marcar los cuatro pulsos.",
        "Completo B dos veces con los dos enlaces breves en su lugar."),
      study("rio-transicion", "Río · Del regreso a la coda", 70, join(call,coda),
        "Reconocé la repetición de A y salí hacia el final.",
        "La coda es la sección que termina la pieza. La anuncian dos semicorcheas en La.",
        "Escuchá el último compás de la llamada y el primero de la coda. Aplaudí las dos semicorcheas de entrada.",
        "Alterná índice y medio en las dos notas rápidas. Prepará el dedo del tres para Do.",
        "Contá cuatro compases de llamada y entrá al quinto con uno e y, dos, tres, cuatro.",
        "Repetí 4–5 sin detenerte. Después completá los ocho compases con el último La de tres tiempos.",
        "Hago la transición dos veces y cierro sin sonar en el último clic."),
      piece(rio, study("rio-de-vuelta", "Río de vuelta", 76, join(...rio),
        "Tocá una obra original completa de dieciocho compases.",
        "Después de la entrada suenan A, B y otra vez A. En la segunda salida de A viene la coda.",
        "Escuchá de principio a fin. Anotá de memoria el orden de las secciones y cantá la entrada de cada una.",
        "Prepará el índice para La agudo al ir a B y los dos dedos alternados para entrar en la coda.",
        "Contá dos compases de entrada y cuatro por sección. Acentuá las llamadas y apagá en el cuatro final.",
        "Ensayá 6–7, 10–11 y 14–15. Elegí la pieza completa sin repetir, activá cuenta previa y tocá hasta el final.",
        "Completo los dieciocho compases a 76 BPM sin detenerme, vuelvo a A y corto el último La en cuatro.")),
    ] },
  ],
};
