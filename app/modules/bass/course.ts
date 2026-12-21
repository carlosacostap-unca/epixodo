import { parsePattern, type Lesson, type Level } from "./curriculum/model";
import { fundamentos } from "./curriculum/fundamentos";
import { ritmo } from "./curriculum/ritmo";
import { diapason } from "./curriculum/diapason";
import { teoria } from "./curriculum/teoria";
import { acompanamiento } from "./curriculum/acompanamiento";
import { estilos } from "./curriculum/estilos";
import { tecnicas } from "./curriculum/tecnicas";
import { improvisacion } from "./curriculum/improvisacion";
import { interpretacion } from "./curriculum/interpretacion";

export type { Lesson, Note, Position } from "./curriculum/model";

export const blocks = [
  { name: "Preparación", seconds: 300 },
  { name: "Técnica", seconds: 600 },
  { name: "Ritmo", seconds: 300 },
  { name: "Aplicación", seconds: 600 },
];
export const goal = blocks.reduce((sum, block) => sum + block.seconds, 0);

function lesson(id: string, title: string, bpm: number, objective: string, concept: string,
  steps: Lesson["steps"], criterion: string, pattern: string): Lesson {
  return { id, version: 1, title, bpm, objective, concept, steps, criterion, bars: parsePattern(pattern) };
}

const firstSounds = [
  lesson("primer-pulso", "Tu primer pulso", 60,
    "Hacé sonar Mi y apagá la cuerda a tiempo.",
    "Sentate con los pies apoyados y el bajo sobre el muslo. La cuerda más gruesa es la 4.ª, Mi. Al aire significa tocar sin pisar ningún traste. Cada clic marca un pulso y cuatro pulsos forman un compás.",
    [
      "Relajá los hombros. De la más gruesa a la más fina, buscá Mi, La, Re y Sol. Compará cada cuerda al aire con el sonido del diapasón.",
      "Apoyá el pulgar de la mano que pulsa en la pastilla, debajo de las cuerdas. Pasá la yema del índice por Mi hacia la palma. Volvé a tocarla suavemente para cortar el sonido.",
      "Encendé el metrónomo. Decí «uno, dos, tres, cuatro» con el clic y repetí. Marcá el uno con el pie.",
      "Tocá Mi al aire en uno y tres. Apagá la cuerda en dos y cuatro, sin volver a pulsarla. Repetí desde el uno.",
    ], "Puedo repetir cuatro compases seguidos con los dos silencios claros.", "40 - 40 -"),
  lesson("alternar", "Índice y medio", 60,
    "Tocá cuatro notas de igual volumen alternando los dedos.",
    "Alternar significa cambiar el dedo que pulsa en cada ataque. El ataque es el instante en que empieza una nota.",
    [
      "Ubicá La, la segunda cuerda más gruesa. Apoyá el pulgar en Mi y dejá la muñeca relajada.",
      "Pulsá La al aire con el índice y dejá que termine apoyado sobre Mi. Hacé lo mismo con el medio. Alterná despacio.",
      "Decí «índice, medio, índice, medio» durante cuatro clics. Repetí con los dedos sobre La sin hacerla sonar.",
      "Tocá La en cada clic. Empezá con el índice, seguí con el medio y repetí la pareja sin acentuar un dedo más que el otro.",
    ], "Mantengo el mismo volumen durante ocho ataques alternados.", "30 30 30 30"),
  lesson("apagar", "Silencios limpios", 60,
    "Detené una nota sin dejar que vibren las cuerdas vecinas.",
    "Apagar consiste en tocar la cuerda sin empujarla contra el mástil. Un silencio dura tanto como el pulso que ocupa.",
    [
      "Pulsá La al aire. Escuchá cómo se desvanece y después cortá otra nota con la yema del dedo.",
      "Apoyá el pulgar en Mi. Pulsá La con el índice y frenala con el medio. Invertí los dedos y repetí.",
      "Contá cuatro clics. En el tercero apoyá los dedos sobre La y mantenela quieta hasta el próximo uno.",
      "Tocá dos La al aire y dejá dos pulsos de silencio. Escuchá si queda una vibración grave en Mi.",
    ], "Dejo dos pulsos completamente silenciosos en cuatro repeticiones.", "30 30 - -"),
];

const pulse = [
  lesson("cuatro", "Contar hasta cuatro", 64,
    "Reconocé el primer pulso mientras cambiás de cuerda.",
    "En 4/4 agrupamos los pulsos de a cuatro. Una negra ocupa uno de esos pulsos. El primer clic más agudo señala el comienzo del compás.",
    [
      "Identificá Mi y La al aire. Tocá cada una cuatro veces sin mirar la mano que pulsa.",
      "Tocá Mi con índice y medio. Al pasar a La, dejá el pulgar sobre Mi para detenerla. Apagá La al volver.",
      "Contá cuatro negras y decí el uno un poco más fuerte. Sostené la cuenta cuando cambie la cuerda.",
      "Tocá dos Mi y dos La. Repetí y hacé coincidir el primer Mi con el acento del metrónomo.",
    ], "Vuelvo a Mi en el primer clic de cuatro compases consecutivos.", "40 40 30 30"),
  lesson("espacio", "Notas y espacios", 64,
    "Mantené el pulso durante los silencios de dos compases distintos.",
    "Un patrón es una secuencia que se repite. El pie sigue marcando el pulso aunque no toques una nota.",
    [
      "Tocá una vez Mi y una vez La. Cortá cada sonido con un dedo al apoyar el pie de nuevo.",
      "Ensayá primero Mi, silencio, La, silencio. Después tocá dos Mi, frená en tres y pulsá La en cuatro.",
      "Contá dos vueltas de cuatro. Aplaudí en uno y tres de la primera y en uno, dos y cuatro de la segunda.",
      "Uní las dos vueltas del patrón. Pasá del último La al primer Mi sin agregar una pausa.",
    ], "Repito tres veces los dos compases sin adelantar los silencios.", "40 - 30 - | 40 40 - 30"),
  lesson("corcheas", "Dos notas por pulso", 56,
    "Dividí cada pulso en dos partes iguales.",
    "Cada mitad del pulso es una corchea. Decí el número con el clic y la palabra «y» justo a mitad de camino hacia el siguiente.",
    [
      "Tocá cuatro La al aire a una nota por clic. Soltá la tensión de la mano antes de acelerar los dedos.",
      "Alterná índice y medio en parejas sobre La. Con el índice tocá el número, con el medio tocá la «y».",
      "Decí «uno y dos y tres y cuatro y». Marcá solo los números con el pie. Probá las dos vueltas sin el bajo.",
      "Tocá ocho corcheas en la primera vuelta. En la segunda cortá el sonido en la «y» del dos y del cuatro.",
    ], "Encajo dos ataques por clic y corto las dos últimas parejas donde corresponde.", "30 30 30 30 30 30 30 30 | 30 30 30 - 30 30 30 -"),
];

const fretboard = [
  lesson("traste", "Tu primera nota pisada", 58,
    "Pasá de Mi a Sol en la misma cuerda.",
    "Los trastes son las barras metálicas del mástil. Contá desde la cejuela, junto a la cabeza del instrumento. El 0 indica cuerda al aire.",
    [
      "Buscá la cuarta cuerda y contá tres barras hacia el cuerpo. Escuchá el Sol del traste 3 en el diapasón.",
      "Apoyá el pulgar detrás del mástil. Pisá con la punta del índice justo antes de la tercera barra. Pulsá Mi y ajustá la presión hasta obtener un Sol limpio.",
      "Con el clic, pulsá al aire en uno y pisá en tres. Apagá en dos y cuatro con la mano que pulsa.",
      "Alterná Mi al aire y Sol en el traste 3. Prepará cada cambio durante el silencio anterior.",
    ], "Toco cuatro Sol claros sin zumbido y vuelvo a Mi a tiempo.", "40 - 43 -"),
  lesson("mapa", "Mi, Sol, La y Do", 60,
    "Encontrá las mismas posiciones sobre las dos cuerdas graves.",
    "Cada traste sube un semitono, el paso más pequeño entre dos posiciones vecinas. Al subir tres trastes desde Mi llegás a Sol y desde La llegás a Do.",
    [
      "Localizá el traste 3 en las cuerdas Mi y La. Escuchá ambas referencias y decí sus nombres.",
      "Alterná aire y traste 3 en Mi. Repetí en La. Levantá el dedo solo lo suficiente para liberar la cuerda.",
      "Decí «Mi, Sol, La, Do» con cuatro clics, un nombre por pulso.",
      "Tocá la secuencia ascendente y después invertí el orden. Mantené el pulso al repetir Do y Mi entre vueltas.",
    ], "Nombro las cuatro notas mientras toco la ida y la vuelta dos veces.", "40 43 30 33 | 33 30 43 40"),
  lesson("cruzar", "De Re a Sol", 60,
    "Cambiá entre las dos cuerdas finas manteniendo quietas las graves.",
    "Cruzar cuerdas implica que la mano que pulsa se desplaza hacia otra cuerda. El pulgar puede acompañar ese movimiento para apagar las cuerdas más graves.",
    [
      "Identificá Re, la segunda cuerda, y Sol, la primera. Tocá cada una al aire mientras apoyás el pulgar en La.",
      "Alterná Re al aire y Mi en su traste 2. Probá Sol al aire y La en su traste 2. Apagá Re al pasar a Sol.",
      "Contá cuatro pulsos. Hacé coincidir el cambio de cuerda con el tres, primero con las cuerdas apagadas.",
      "Tocá Re, Mi, Sol y La. En la segunda vuelta regresá por las mismas posiciones y dejá libre el cuarto pulso.",
    ], "Completo tres vueltas sin que se escuchen Mi o La graves.", "20 22 10 12 | 10 22 20 -"),
];

const firstLine = [
  lesson("quinta", "Tónica y quinta", 64,
    "Construí un acompañamiento con dos notas relacionadas.",
    "La tónica es la nota de referencia. Su quinta justa suena siete semitonos más arriba. Para Mi, la quinta es Si, en el traste 2 de La.",
    [
      "Compará el sonido de Mi al aire con el de Si en la cuerda La. Cantá el salto entre ambos.",
      "Dejá un dedo preparado sobre el traste 2 de La. Alterná entre Mi al aire y Si sin dejar que suenen juntos.",
      "Decí «Mi, dos, Si, cuatro». En dos y cuatro apagá la nota anterior con la mano que pulsa.",
      "Alterná tónica y quinta con silencios. En la segunda vuelta agregá otro Mi en dos.",
    ], "Vuelvo a la tónica después de cada quinta sin perder el primer pulso.", "40 - 32 - | 40 40 32 -"),
  lesson("motivo", "Una idea con variación", 68,
    "Transformá el final de una frase sin cambiar su comienzo.",
    "Un motivo es una idea musical corta y reconocible. Una variación conserva parte de esa idea y modifica otra.",
    [
      "Ubicá La al aire, Do en su traste 3 y Mi en el traste 2 de Re. Escuchá la secuencia antes de tocar.",
      "Tocá La, Do y Mi lentamente. Ensayá el regreso desde Mi hasta Do con un movimiento corto de la mano.",
      "Decí «La, Do, Mi, silencio» en la primera vuelta y «La, Do, Mi, Do» en la segunda.",
      "Tocá las dos vueltas con el mismo comienzo. Cortá en cuatro la primera vez y agregá Do la segunda.",
    ], "Alterno ambos finales tres veces sin modificar los primeros tres pulsos.", "30 33 22 - | 30 33 22 33"),
  lesson("linea", "Cuatro compases seguidos", 72,
    "Uní todo lo aprendido en una línea de bajo que vuelve al comienzo.",
    "Una línea de bajo conecta notas y silencios para sostener la música. Esta frase tiene cuatro compases de 4/4. Cada columna representa un pulso.",
    [
      "Repasá por separado Mi y Sol en la cuarta cuerda, La, Si y Do en la tercera y Mi en la segunda.",
      "Practicá las dos primeras filas lentamente. Luego uní la tercera con la cuarta y probá el salto final desde Si a Mi al aire.",
      "Contá cuatro grupos de cuatro. Apagá en el último pulso de los compases uno y tres y en el segundo pulso del cuarto.",
      "Tocá las cuatro filas de corrido. Volvé al primer Mi inmediatamente después del Si final. Repetí y subí el tempo solo si todos los ataques siguen claros.",
    ], "Toco dos vueltas completas a 72 BPM sin perder el pulso ni los silencios.", "40 43 30 - | 30 33 22 33 | 40 40 32 - | 43 - 30 32"),
];

const iniciacion: Level = {
  id:"iniciacion", title:"Iniciación",
  units: [
    { title:"Primer sonido", lessons:firstSounds },
    { title:"Pulso", lessons:pulse },
    { title:"Diapasón", lessons:fretboard },
    { title:"Primera línea", lessons:firstLine },
  ],
};

export const levels = [iniciacion, fundamentos, ritmo, diapason, teoria, acompanamiento, estilos,
  tecnicas, improvisacion, interpretacion].map((level, index) => ({
    ...level, number:index+1, lessons:level.units.flatMap(unit => unit.lessons),
  }));
const entries = levels.flatMap(level => level.units.flatMap(unit =>
  unit.lessons.map(lesson => ({ level, unit, lesson }))
));
export const lessons = entries.map(entry => entry.lesson);
export const catalogue = new Map(entries.map((entry,index) => [
  entry.lesson.id, { ...entry, number:index+1, prerequisite:lessons[index-1]?.id },
]));

// Keep published versions here when retiring or replacing a lesson.
const historical: Lesson[] = [];
const versions = new Map([...historical, ...lessons].map(l => [l.id + "@" + l.version, l]));
export function lessonVersion(id: string, version: number) {
  return Number.isInteger(version) ? versions.get(id + "@" + version) : undefined;
}
