import type { Note } from "../course";

export const maxSongBytes = 256 * 1024;
export const maxBars = 256;
export const difficulties = ["inicial","media","avanzada"] as const;
type Part = { id:string; name:string; bars:string[][] };
export type Song = {
  version:1;
  title:string;
  style:string;
  difficulty:typeof difficulties[number];
  key:string;
  bpm:number;
  sections:Part[];
  order:string[];
};
export type Appearance = { id:string; name:string; index:number; first:number; last:number };
export type Score = { bars:(Note|null)[][]; appearances:Appearance[] };

function fields(value:unknown, expected:string[], where:string) {
  if (!value || typeof value!=="object" || Array.isArray(value)) throw Error(where+" debe ser un objeto.");
  const keys = Object.keys(value);
  if (keys.some(key=>!expected.includes(key))) throw Error(where+" contiene campos inesperados.");
  const missing = expected.find(key=>!Object.hasOwn(value,key));
  if (missing) throw Error(where+" requiere el campo "+missing+".");
  return value as Record<string,unknown>;
}

function plain(value:unknown, label:string) {
  if (typeof value!=="string" || !value.trim() || value.length>120 ||
      !/^[\p{L}\p{M}\p{N} .,¡!¿?'’“”"()&+#♭♯·–—_-]+$/u.test(value) ||
      /[\p{L}\d-]+\.[\p{L}]{2,}/u.test(value))
    throw Error(label+" debe ser texto plano de hasta 120 caracteres, sin enlaces ni código.");
  return value.trim();
}

function identifier(value:unknown) {
  if (typeof value!=="string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(value))
    throw Error("Cada ID debe tener de 1 a 64 letras sin tildes, números o guiones.");
  return value;
}

// Rebuild in a fixed property order. The same representation is used for
// duplicate checks and export, without internal IDs or personal assessments.
export function validateSong(value:unknown):Song {
  const data = fields(value,["version","title","style","difficulty","key","bpm","sections","order"],"La pieza");
  if (data.version!==1) throw Error("Solo se admite la versión 1 de la plantilla.");
  const {bpm,difficulty} = data;
  if (typeof bpm!=="number" || !Number.isInteger(bpm) || bpm<40 || bpm>200)
    throw Error("El tempo debe ser un número entero entre 40 y 200 BPM.");
  if (difficulty!=="inicial" && difficulty!=="media" && difficulty!=="avanzada")
    throw Error("Elegí dificultad inicial, media o avanzada.");
  if (!Array.isArray(data.sections) || !data.sections.length || data.sections.length>maxBars)
    throw Error("Incluí entre 1 y 256 secciones.");
  if (!Array.isArray(data.order) || !data.order.length || data.order.length>maxBars)
    throw Error("El orden debe tener entre 1 y 256 entradas.");
  const sizes = new Map<string,number>();
  const sections = data.sections.map((item:unknown,i:number)=>{
    const part = fields(item,["id","name","bars"],"La sección "+(i+1));
    const id = identifier(part.id);
    if (sizes.has(id)) throw Error("ID de sección repetido «"+id+"».");
    const name = plain(part.name,"El nombre de la sección "+(i+1));
    if (!Array.isArray(part.bars) || !part.bars.length || part.bars.length>maxBars)
      throw Error("La sección «"+name+"» debe tener entre 1 y 256 compases.");
    sizes.set(id,part.bars.length);
    const bars = part.bars.map((bar:unknown,j:number)=>{
      const location = "Sección «"+name+"», compás "+(j+1)+". ";
      if (!Array.isArray(bar) || ![4,8,16].includes(bar.length))
        throw Error(location+"Usá 4, 8 o 16 celdas por compás.");
      return bar.map((cell:unknown,k:number)=>{
        if (typeof cell!=="string" || !/^(?:-|[1-4](?:[0-9]|1[0-2]))$/.test(cell))
          throw Error(location+"Revisá la celda "+(k+1)+". Usá cuerda 1–4 y traste 0–12 o un guion para el silencio.");
        return cell;
      });
    });
    return {id,name,bars};
  });
  let count = 0;
  const order = data.order.map((ref:unknown)=>{
    const id = identifier(ref);
    const length = sizes.get(id);
    if (!length) throw Error("El orden menciona una sección inexistente «"+id+"».");
    count += length;
    if (count>maxBars) throw Error("La pieza supera los 256 compases al incluir las repeticiones.");
    return id;
  });
  return {version:1,title:plain(data.title,"El título"),style:plain(data.style,"El estilo"),
    difficulty,key:plain(data.key,"La tonalidad"),bpm,sections,order};
}

export function checkSize(bytes:number) {
  if (bytes>maxSongBytes) throw Error("El archivo supera el límite de 256 KiB.");
}

export function decodeSong(bytes:ArrayBuffer) {
  checkSize(bytes.byteLength);
  let raw:string;
  try { raw = new TextDecoder("utf-8",{fatal:true}).decode(bytes); }
  catch { throw Error("Guardá el archivo con codificación UTF-8."); }
  let data:unknown;
  try { data = JSON.parse(raw); }
  catch { throw Error("El JSON no es válido. Revisá el archivo con la plantilla."); }
  return validateSong(data);
}

export function serializeSong(song:Song) {
  return JSON.stringify(validateSong(song));
}

export function arrangeSong(song:Song):Score {
  const parts = new Map(song.sections.map(s=>[s.id,s]));
  const counts = new Map<string,number>();
  const bars:Score["bars"] = [];
  const appearances = song.order.map((id,index)=>{
    const part = parts.get(id)!;
    const first = bars.length;
    const number = (counts.get(id) ?? 0)+1;
    counts.set(id,number);
    const name = part.name+(song.order.indexOf(id)!==song.order.lastIndexOf(id) ? " "+number : "");
    for (const bar of part.bars) {
      bars.push(bar.map(cell=>cell==="-" ? null : {string:Number(cell[0]),fret:Number(cell.slice(1))}));
    }
    return {id,name,index,first,last:bars.length-1};
  });
  return {bars,appearances};
}

export function transition(score:Score,index:number) {
  const before = score.appearances[index];
  const next = score.appearances[index+1];
  if (!before || !next) throw Error("Elegí dos secciones consecutivas.");
  return {first:before.last,last:next.first};
}

export function normalized(text:string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim();
}

export function matches(song:Song, query:string, style:string, difficulty:string) {
  return (!style || normalized(song.style)===normalized(style)) &&
    (!difficulty || difficulty===song.difficulty) && normalized(song.title).includes(normalized(query));
}
