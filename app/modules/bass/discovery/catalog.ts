import { validateGuide, type Guide } from "../guides/guide";
import type { Saved } from "../guides/storage";

export const operations = ["consult","practice","copy","edit","export","ai"] as const;
export type Operation = typeof operations[number];
export type Entry = {
  origin:"private"|"included"|"external"; provider:string; id:string; revision:number;
  title:string; artist?:string; edition?:string; videoId:string|null;
  credit:string; attributionRequired:boolean; permissions:Operation[]; guide?:Guide;
};
export type Query = {title:string;artist:string};
export type Settings = {catalog:string|null; metadata:boolean};

export function personal({id,revision,guide}:Saved):Entry {
  return {origin:"private",provider:"Mis guías",id,revision,title:guide.title,videoId:guide.videoId,
    credit:guide.source,permissions:[...operations],attributionRequired:false,guide};
}

export function original(raw:unknown):Entry {
  const guide = validateGuide(raw);
  return {...personal({id:"luces-del-anden",revision:1,guide}),origin:"included",
    provider:"Epixodo",edition:"Ejemplo original",artist:"Epixodo"};
}

export function keyOf(item:Entry) {
  return JSON.stringify([item.origin,item.provider,item.id,item.revision]);
}

function normalized(value:string) {
  return value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim().replace(/\s+/g," ");
}

export function indexCatalog(entries:Entry[]) {
  const byVideo = new Map<string,Entry[]>();
  const unique = new Map<string,Entry>();
  for (const item of entries) {
    if (!item.permissions.includes("consult") || unique.has(keyOf(item))) continue;
    unique.set(keyOf(item),item);
    if (item.videoId) {
      const group = byVideo.get(item.videoId) ?? [];
      group.push(item);
      byVideo.set(item.videoId,group);
    }
  }
  return {
    direct:(id:string)=>byVideo.get(id) ?? [],
    alternatives(video:string,query:Query) {
      const title = normalized(query.title), artist = normalized(query.artist);
      return [...unique.values()].filter(item=>item.videoId!==video && (title || artist) &&
        normalized(item.title).includes(title) && (!artist || normalized(item.artist ?? "").includes(artist)));
    },
  };
}

export function canCopy(item:Entry) {
  // V1 has neither immutable credits nor a field for downstream restrictions.
  return !item.attributionRequired && operations.every(op=>item.permissions.includes(op));
}

export function playable(item:Entry,video:string) {
  return item.videoId===video && item.permissions.includes("consult") && item.permissions.includes("practice");
}

export function preferredEntry(matches:Entry[],video:string,preferred?:string) {
  const usable = matches.filter(item=>playable(item,video));
  if (preferred) return usable.find(item=>item.origin==="private" && item.id===preferred);
  return usable.length===1 ? usable[0] : undefined;
}

export function checked(item:Entry,raw:unknown=item.guide) {
  const guide = validateGuide(raw);
  if (guide.videoId!==item.videoId || guide.title!==item.title) throw new Error("La ficha y la guía no coinciden.");
  return guide;
}

export function forPractice(item:Entry,video:string):Saved|undefined {
  if (!playable(item,video) || !item.guide) return;
  return {id:item.origin==="private" ? item.id : keyOf(item),revision:item.revision,guide:checked(item)};
}

export type Assistant = (video:string,item?:Entry)=>void;
export function offerAssistant(assist:Assistant|undefined,video:string,item?:Entry) {
  if (!assist) return;
  if (!item) return assist(video);
  if (!item.permissions.includes("ai") || !playable(item,video))
    throw new Error("La ficha no autoriza preparar esta versión con IA.");
  assist(video,{...item,guide:checked(item)});
}

export function latest(item:Entry,rows:Saved[]) {
  const saved = rows.find(row=>row.id===item.id && row.revision===item.revision);
  if (!saved || saved.guide.videoId!==item.videoId) throw new Error("La guía cambió en otra pestaña. Actualizá las guías y volvé a elegir.");
  return saved;
}

export type EditorStart = {saved?:Saved;sample?:Guide;video:string};
export type Practice = {session:number;saved:Saved;source:string};
