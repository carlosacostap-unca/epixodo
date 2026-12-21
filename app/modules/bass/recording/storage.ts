import type { Take } from "./capture";

type Change = {save:Take} | {remove:string};

// A single row owns the encoded audio and its musical reference. Waveforms
// are derived in memory and never have a separate persistent lifetime.
export function takesFor(owner:string, signal:AbortSignal, change?:Change):Promise<Take[]> {
  return new Promise((resolve,reject)=>{
    signal.throwIfAborted();
    const opening = indexedDB.open("epixodo-bass-takes",1);
    let transaction:IDBTransaction | undefined;
    let finished = false;
    function finish(error?:unknown, list?:Take[]) {
      if (finished) return;
      finished = true;
      signal.removeEventListener("abort",abort);
      transaction?.db.close();
      if (list) resolve(list);
      else reject(error);
    }
    function abort() {
      try { transaction?.abort(); } catch { /* Already closed. */ }
      finish(signal.reason);
    }
    signal.addEventListener("abort",abort,{once:true});
    opening.onupgradeneeded = ()=>{
      if (finished) return opening.transaction?.abort();
      const store = opening.result.createObjectStore("takes",{keyPath:["owner","take.id"]});
      store.createIndex("owner","owner");
    };
    opening.onerror = ()=>finish(opening.error);
    opening.onblocked = ()=>finish(Error("Almacén bloqueado"));
    opening.onsuccess = ()=>{
      const db = opening.result;
      if (finished) return db.close();
      db.onversionchange = ()=>db.close();
      try {
        const tx = transaction = db.transaction("takes",change ? "readwrite" : "readonly");
        tx.onabort = ()=>finish(tx.error);
        const store = tx.objectStore("takes");
        if (change && "save" in change) store.add({owner,take:change.save});
        if (change && "remove" in change) store.delete([owner,change.remove]);
        const read = store.index("owner").getAll(owner);
        tx.oncomplete = ()=>{
          const takes:Take[] = read.result.map(row=>row.take);
          finish(undefined,takes.sort((a,b)=>b.date-a.date));
        };
      } catch (error) {
        try { transaction?.abort(); } catch { /* No active transaction. */ }
        db.close();
        finish(error);
      }
    };
  });
}
