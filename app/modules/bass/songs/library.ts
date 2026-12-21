import { originals, type Piece } from "./catalog";
import { serializeSong, validateSong, type Song } from "./score";

export const ratings = { pending:"Sin evaluar", review:"En práctica", learned:"Lograda" };
export type Rating = keyof typeof ratings;
export type Item = Piece & { progress:Record<string,Rating> };
type Row = { owner:string; id:string; revision:number; song?:Song; progress:Item["progress"] };
type Change =
  | { kind:"import"; id:string; song:Song; copy:boolean }
  | { kind:"remove"; id:string; revision:number }
  | { kind:"rate"; id:string; revision:number; section:string|null; value:Rating };

export function ratingKey(section:string|null) {
  return section===null ? "whole" : "section/"+section;
}

export function itemsFor(owner:string, rows:Row[]):Item[] {
  const owned = rows.filter(row=>row.owner===owner);
  const catalog = originals.map(piece=>{
    const row = owned.find(r=>r.id===piece.id && r.revision===piece.revision);
    return {...piece,progress:row?.progress ?? {}};
  });
  const imported = owned.flatMap(row=>row.song ? [{
    id:row.id, revision:row.revision, personal:true, song:validateSong(row.song), progress:row.progress,
  }] : []);
  return [...catalog,...imported];
}

export function duplicate(items:Item[], song:Song) {
  const json = serializeSong(song);
  return items.some(item=>JSON.stringify(item.song)===json);
}

export class DuplicateSong extends Error {}

// The import and all its assessments share one row. A delete cannot leave
// orphan progress, and a new arrangement always gets its own immutable ID.
export function planChange(items:Item[],owner:string,change:Change):Row|null {
  if (change.kind==="import") {
    const song = validateSong(change.song);
    if (!change.copy && duplicate(items,song)) throw new DuplicateSong("Ya existe esa pieza. Confirmá si querés una copia.");
    return {owner,id:change.id,revision:1,song,progress:{}};
  }
  const item = items.find(p=>p.id===change.id && p.revision===change.revision);
  if (!item) throw Error("La pieza cambió o ya no está disponible. Volvé a abrir la biblioteca.");
  if (change.kind==="remove") {
    if (!item.personal) throw Error("Las obras del catálogo se conservan.");
    return null;
  }
  if (change.section!==null && !item.song.sections.some(s=>s.id===change.section)) throw Error("Sección desconocida.");
  const progress = {...item.progress,[ratingKey(change.section)]:change.value};
  return {owner,id:item.id,revision:item.revision,song:item.personal ? item.song : undefined,progress};
}

// Read and check the current owner inside the same transaction as the write.
// Other tabs cannot slip in an identical import or resurrect a deleted piece.
export function library(owner:string, signal:AbortSignal, change?:Change):Promise<Item[]> {
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const opening = indexedDB.open("epixodo-bass-songs",1);
    let transaction:IDBTransaction | undefined;
    let closed = false;
    function done(error?:unknown, items?:Item[]) {
      if (closed) return;
      closed = true;
      signal.removeEventListener("abort",cancel);
      transaction?.db.close();
      if (items) resolve(items);
      else reject(error);
    }
    function cancel() {
      try { transaction?.abort(); } catch { /* Already committed. */ }
      done(signal.reason);
    }
    signal.addEventListener("abort",cancel,{once:true});
    opening.onblocked = ()=>done(Error("Cerrá las otras pestañas de Epixodo y volvé a abrir la biblioteca."));
    opening.onerror = ()=>done(opening.error);
    opening.onupgradeneeded = ()=>{
      if (closed) return opening.transaction?.abort();
      const store = opening.result.createObjectStore("pieces",{keyPath:["owner","id","revision"]});
      store.createIndex("owner","owner");
    };
    opening.onsuccess = ()=>{
      const db = opening.result;
      if (closed) return db.close();
      db.onversionchange = ()=>db.close();
      try {
        const tx = transaction = db.transaction("pieces",change ? "readwrite" : "readonly");
        const store = tx.objectStore("pieces");
        const read = store.index("owner").getAll(owner);
        let next:Item[];
        let cause:unknown;
        tx.onabort = ()=>done(cause ?? tx.error);
        tx.oncomplete = ()=>done(undefined,next);
        read.onsuccess = ()=>{
          try {
            const rows:Row[] = read.result;
            next = itemsFor(owner,rows);
            if (!change) return;
            const row = planChange(next,owner,change);
            if (row) {
              if (change.kind==="import") store.add(row);
              else store.put(row);
            } else if (change.kind==="remove") {
              store.delete([owner,change.id,change.revision]);
            }
            const index = rows.findIndex(r=>r.id===change.id && change.kind!=="import" && r.revision===change.revision);
            if (index>=0) rows.splice(index,1);
            if (row) rows.splice(index<0 ? rows.length : index,0,row);
            next = itemsFor(owner,rows);
          } catch (error) {
            cause = error;
            tx.abort();
          }
        };
      } catch (error) {
        db.close();
        done(error);
      }
    };
  });
}
