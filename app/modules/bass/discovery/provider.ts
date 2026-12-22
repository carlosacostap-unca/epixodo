import { z } from "zod";
import { checked, operations, type Entry, type Settings } from "./catalog";

const text = z.string().trim().min(1).max(120).regex(/^[^\p{Cc}\p{Cf}<>]+$/u);
const id = z.string().regex(/^[\w-]{1,96}$/);
const revision = z.number().int().positive();
const videoId = z.string().regex(/^[\w-]{11}$/);
const field = text.or(z.literal(""));
export const action = z.discriminatedUnion("op",[
  z.strictObject({op:z.literal("settings")}),
  z.strictObject({op:z.literal("metadata"),videoId}),
  z.strictObject({op:z.literal("search"),title:field,artist:field,page:z.number().int().min(1).max(1000),provider:text}),
  z.strictObject({op:z.literal("read"),id,revision,provider:text}),
]);
type Action = z.infer<typeof action>;
const card = z.strictObject({
  id,revision,title:text,artist:text.optional(),edition:text.optional(),videoId:videoId.nullable(),
  credit:text,attributionRequired:z.boolean(),permissions:z.array(z.enum(operations)).max(operations.length),
});
const pageSchema = z.strictObject({items:z.array(z.unknown()).max(20),more:z.boolean()});
const record = card.extend({guide:z.unknown()});

function source() {
  const {BASS_CATALOG_URL:url,BASS_CATALOG_TOKEN:token,BASS_CATALOG_PERMISSIONS:permissions} = process.env;
  if (!url || !token || !permissions) return;
  const endpoint = URL.canParse(url) ? new URL(url) : null;
  if (!endpoint || endpoint.protocol!=="https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) return;
  const grants = permissions.split(",").map(s=>s.trim());
  if (!grants.includes("consult")) return;
  return {endpoint,token,grants};
}

export class ServiceError extends Error {
  status:number;
  constructor(message:string,status=502) { super(message); this.status=status; }
}

export async function jsonBody(message:Request|Response, limit:number) {
  const reader = message.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8",{fatal:true});
  let value = "";
  for (;;) {
    const {value:chunk,done} = await reader.read();
    if (done) return JSON.parse(value+decoder.decode());
    limit-=chunk.byteLength;
    if (limit<0) {
      await reader.cancel();
      throw new Error("Body too large");
    }
    value+=decoder.decode(chunk,{stream:true});
  }
}

async function request(url:URL,init:RequestInit,signal:AbortSignal) {
  const response = await fetch(url,{...init,signal,cache:"no-store",redirect:"error"});
  if (response.status===429 || response.status===403) throw new ServiceError("Cuota agotada o acceso denegado por la fuente.",429);
  if (!response.ok) throw new ServiceError("La fuente no está disponible.");
  return jsonBody(response,300*1024);
}

export async function resolveAction(input:Action,abort:AbortSignal) {
  const catalog = source();
  const key = process.env.BASS_YOUTUBE_API_KEY;
  if (input.op==="settings") return {catalog:catalog?.endpoint.host ?? null,metadata:!!key} satisfies Settings;
  const deadline = AbortSignal.timeout(8000);
  const signal = AbortSignal.any([abort,deadline]);
  try {
    signal.throwIfAborted();
    if (input.op==="metadata") {
      if (!key) throw new ServiceError("Información adicional de YouTube sin configurar.",503);
      const url = new URL("https://www.googleapis.com/youtube/v3/videos");
      url.search = new URLSearchParams({id:input.videoId,part:"snippet",fields:"items(id,snippet(title,channelTitle))"}).toString();
      const data = await request(url,{headers:{"X-Goog-Api-Key":key}},signal);
      const item = data.items?.[0];
      if (item?.id!==input.videoId || typeof item.snippet?.title!=="string" || typeof item.snippet.channelTitle!=="string")
        throw new ServiceError("YouTube no informó el título o el canal.");
      return {title:item.snippet.title.slice(0,200),channel:item.snippet.channelTitle.slice(0,200)};
    }
    if (!catalog || input.provider!==catalog.endpoint.host) throw new ServiceError("El catálogo cambió o no está configurado.",503);
    const {endpoint,token,grants} = catalog;
    const body = input.op==="search" ? {op:input.op,title:input.title,artist:input.artist,page:input.page,limit:20}
      : {op:input.op,id:input.id,revision:input.revision};
    const data = await request(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
      body:JSON.stringify(body)},signal);
    signal.throwIfAborted();

    function entry(info:z.infer<typeof card>):Entry {
      const permissions = info.permissions.filter(op=>grants.includes(op));
      if (!permissions.includes("consult")) throw new ServiceError("La fuente no permite consultar esta ficha.",403);
      return {...info,origin:"external",provider:endpoint.host,permissions};
    }
    if (input.op==="search") {
      const {items,more} = pageSchema.parse(data);
      const results:Entry[] = [];
      for (const raw of items) {
        const parsed = card.safeParse(raw);
        if (parsed.success && parsed.data.permissions.includes("consult")) results.push(entry(parsed.data));
      }
      return {items:results,more:more && input.page<1000,invalid:items.length-results.length};
    }
    const {guide,...info} = record.parse(data);
    if (info.id!==input.id || info.revision!==input.revision) throw new ServiceError("La versión cambió. Repetí la búsqueda.",409);
    const item = entry(info);
    if (!item.permissions.includes("practice")) throw new ServiceError("Esta ficha solo admite consulta.",403);
    return {...item,guide:checked(item,guide)};
  } catch (error) {
    if (deadline.aborted) throw new ServiceError("La fuente no respondió en 8 segundos.",504);
    if (abort.aborted) throw new ServiceError("Consulta cancelada.",408);
    if (error instanceof ServiceError) throw error;
    throw new ServiceError("La fuente no respondió o devolvió una ficha o guía inválida.");
  }
}
