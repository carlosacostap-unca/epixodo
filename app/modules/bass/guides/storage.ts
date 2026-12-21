import { validateGuide, type Guide } from "./guide";

export type Saved = { id:string; revision:number; guide:Guide };
type Row = Saved & { owner:string };
export type Change = Pick<Saved,"id"|"revision"> & ({kind:"save";guide:Guide}|{kind:"delete"});
const database = "epixodo-bass-guides";

export class Conflict extends Error {
  constructor() { super("La guía cambió o se eliminó en otra pestaña. Guardá una copia o volvé a abrirla."); }
}

export function nextRow(owner:string, change:Change, current?:Row):Row|null {
  if (current ? current.owner!==owner || current.id!==change.id || current.revision!==change.revision
              : change.revision!==0 || change.kind==="delete") throw new Conflict();
  if (change.kind==="delete") return null;
  return { owner, id:change.id, revision:change.revision+1, guide:validateGuide(change.guide) };
}

export async function guides(owner:string, signal:AbortSignal, change?:Change):Promise<Saved[]> {
  signal.throwIfAborted();
  if (!change && indexedDB.databases) {
    const databases = await indexedDB.databases();
    if (!databases.some(info=>info.name===database)) return [];
  }
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const request = indexedDB.open(database,1);
    let tx:IDBTransaction|undefined;
    let ended = false;
    function finish(items?:Saved[],error?:unknown) {
      if (ended) return;
      ended = true;
      signal.removeEventListener("abort",cancel);
      tx?.db.close();
      if (items) resolve(items);
      else reject(error);
    }
    function cancel() {
      try { tx?.abort(); } catch { /* Already committed. */ }
      finish(undefined,signal.reason);
    }
    signal.addEventListener("abort",cancel,{once:true});
    request.onblocked = ()=>finish(undefined,Error("Cerrá las demás pestañas de Epixodo y reintentá."));
    request.onerror = ()=>finish(undefined,request.error);
    request.onupgradeneeded = ()=>{
      if (ended) return request.transaction?.abort();
      const db = request.result;
      db.createObjectStore("guides",{keyPath:["owner","id"]}).createIndex("owner","owner");
      db.createObjectStore("attempts",{keyPath:["owner","guideId","id"]}).createIndex("guide",["owner","guideId"]);
    };
    request.onsuccess = ()=>{
      const db = request.result;
      if (ended) return db.close();
      db.onversionchange = ()=>db.close();
      try {
        const transaction = tx = db.transaction(["guides","attempts"],change ? "readwrite" : "readonly");
        const store = transaction.objectStore("guides");
        let items:Saved[] = [];
        let cause:unknown;
        transaction.onabort = ()=>finish(undefined,cause ?? transaction.error);
        transaction.oncomplete = ()=>finish(items);
        // Compare the revision and mutate both stores under the same write lock.
        const read = store.index("owner").getAll(owner);
        read.onsuccess = ()=>{
          try {
            const rows:Row[] = read.result;
            if (change) {
              const index = rows.findIndex(row=>row.id===change.id);
              const next = nextRow(owner,change,rows[index]);
              if (index>=0) rows.splice(index,1);
              if (next) {
                store.put(next);
                rows.push(next);
              } else {
                store.delete([owner,change.id]);
                const attempts = transaction.objectStore("attempts");
                const cursor = attempts.index("guide").openKeyCursor([owner,change.id]);
                cursor.onsuccess = ()=>{
                  if (!cursor.result) return;
                  attempts.delete(cursor.result.primaryKey);
                  cursor.result.continue();
                };
              }
            }
            items = rows.map(({id,revision,guide})=>({id,revision,guide:validateGuide(guide)}))
              .sort((a,b)=>a.guide.title.localeCompare(b.guide.title,"es"));
          } catch (error) {
            cause = error;
            transaction.abort();
          }
        };
      } catch (error) {
        db.close();
        finish(undefined,error);
      }
    };
  });
}
