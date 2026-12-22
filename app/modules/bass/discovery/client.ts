import type { Entry, Query } from "./catalog";

type RequestData = {op:"settings"} | {op:"metadata";videoId:string}
  | ({op:"search";provider:string;page:number} & Query)
  | {op:"read";provider:string;id:string;revision:number};

export async function request<T>(owner:string,input:RequestData,signal:AbortSignal):Promise<T> {
  const response = await fetch("/api/bass/song-discovery",{
    method:"POST",signal,cache:"no-store",body:JSON.stringify(input),
    headers:{"Content-Type":"application/json","X-Workspace-Owner":owner},
  });
  const data = await response.json();
  signal.throwIfAborted();
  if (!response.ok) throw new Error(data.error || "La consulta falló.");
  return data;
}

export async function readEntry(owner:string,entry:Entry,signal:AbortSignal) {
  const {provider,id,revision} = entry;
  const current = await request<Entry>(owner,{op:"read",provider,id,revision},signal);
  if (current.videoId!==entry.videoId || current.title!==entry.title ||
      current.artist!==entry.artist || current.edition!==entry.edition)
    throw new Error("La ficha cambió. Volvé a buscar la canción.");
  return current;
}

export function problem(error:unknown) {
  return error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError) ?
    error.message : "No pudimos consultar la fuente. Revisá tu conexión.";
}
