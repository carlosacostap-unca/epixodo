import { chordRoots, keys } from "../band";
import { validVideoId } from "../youtube/link";

export type Segment = { start:number; end:number; chord:string|null };
export type Section = { id:string; name:string; start:number; end:number; segments:Segment[] };
export type Guide = {
  format:"bass-chord-guide"; version:1; title:string; source:string; videoId:string|null; sections:Section[];
};
export const maxBytes = 256 * 1024;
export const maxSections = 256;
export const maxSegments = 4096;

const naturals:Record<string,number> = { C:0, D:2, E:4, F:5, G:7, A:9, B:11 };
export function parseChord(text:string) {
  const match = /^([A-Ga-g])([#♯b♭]?)(m?)$/.exec(text.trim());
  if (!match) return null;
  const shift = !match[2] ? 0 : /[#♯]/.test(match[2]) ? 1 : -1;
  const root = (naturals[match[1].toUpperCase()] + shift + 12) % 12;
  const quality = match[3] ? "menor" : "mayor";
  return { root, quality, symbol:chordRoots[root]+match[3], label:keys[root]+" "+quality };
}

export class GuideError extends Error {
  section?:number;
  row?:number;
  constructor(message:string, section?:number, row?:number) {
    const part = section===undefined ? "" : "Sección "+(section+1);
    const mark = row===undefined ? "" : ", marca "+(row+1);
    super((part ? part+mark+". " : "")+message);
    this.section = section;
    this.row = row;
  }
}

function fields(value:unknown, allowed:string[], section?:number, row?:number) {
  if (!value || typeof value!=="object" || Array.isArray(value) ||
      Object.keys(value).some(key=>!allowed.includes(key)))
    throw new GuideError("El documento tiene campos inesperados o una estructura inválida.",section,row);
  return value as Record<string,unknown>;
}

function plain(value:unknown, label:string, section?:number) {
  if (typeof value!=="string" || !value.trim() || value.length>120 || /[\p{Cc}\p{Cf}<>]/u.test(value))
    throw new GuideError("Escribí "+label+" en texto simple, de 1 a 120 caracteres.",section);
  return value.trim();
}

function interval({start,end}:Record<string,unknown>, section:number, row?:number) {
  if (typeof start!=="number" || typeof end!=="number" || !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) || start<0 || end<=start)
    throw new GuideError("Revisá los tiempos. El inicio debe ser positivo o cero y el fin debe ser posterior.",section,row);
  return {start,end};
}

export function checkBytes(size:number) {
  if (size>maxBytes) throw new GuideError("La guía supera el límite de 256 KiB.");
}

export function validateGuide(raw:unknown):Guide {
  const data = fields(raw,["format","version","title","source","videoId","sections"]);
  if (data.format!=="bass-chord-guide" || data.version!==1)
    throw new GuideError("Usá el formato bass-chord-guide, versión 1.");
  const title = plain(data.title,"un título");
  const source = plain(data.source,"la procedencia");
  const videoId = data.videoId ?? null;
  if (videoId!==null && !validVideoId(videoId)) throw new GuideError("Referencia de YouTube inválida.");
  const sections = validateSections(data.sections);
  if (!sections.some(s=>s.segments.length)) throw new GuideError("Agregá al menos una marca de acorde o silencio.");
  const guide:Guide = {format:"bass-chord-guide",version:1,title,source,videoId,sections};
  checkBytes(new TextEncoder().encode(JSON.stringify(guide)).length);
  return guide;
}

export function validateSections(parts:unknown):Section[] {
  if (!Array.isArray(parts) || !parts.length || parts.length>maxSections)
    throw new GuideError("Incluí entre 1 y 256 secciones.");
  const ids = new Set<string>();
  let previousEnd = 0, total = 0;
  return parts.map((value:unknown,i:number)=>{
    const part = fields(value,["id","name","start","end","segments"],i);
    const id = part.id;
    if (typeof id!=="string" || !/^[\w-]{1,64}$/.test(id) || ids.has(id))
      throw new GuideError("Identificador de sección inválido o repetido.",i);
    ids.add(id);
    const name = plain(part.name,"un nombre de sección",i);
    const {start,end} = interval(part,i);
    if (start<previousEnd) throw new GuideError("La sección empieza antes de que termine la anterior.",i);
    previousEnd = end;
    if (!Array.isArray(part.segments)) throw new GuideError("Falta la lista de marcas.",i);
    total += part.segments.length;
    if (total>maxSegments) throw new GuideError("Se admiten hasta 4096 marcas por guía.",i);
    let cursor = start;
    const segments = part.segments.map((item:unknown,j:number)=>{
      const mark = fields(item,["start","end","chord"],i,j);
      const range = interval(mark,i,j);
      if (range.start<start || range.end>end) throw new GuideError("La marca queda fuera de la sección.",i,j);
      if (range.start<cursor) throw new GuideError("La marca se superpone con la anterior o está fuera de orden.",i,j);
      cursor = range.end;
      if (mark.chord===null) return {...range,chord:null};
      const parsed = typeof mark.chord==="string" && parseChord(mark.chord);
      if (!parsed) throw new GuideError("Usá un acorde mayor o menor, por ejemplo C, Em o F#m.",i,j);
      return {...range,chord:parsed.symbol};
    });
    return {id,name,start,end,segments};
  });
}

export function decodeGuide(bytes:ArrayBuffer) {
  checkBytes(bytes.byteLength);
  let data:unknown;
  try { data = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)); }
  catch { throw new GuideError("Elegí un archivo JSON válido en UTF-8."); }
  return validateGuide(data);
}
