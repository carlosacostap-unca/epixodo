import { z } from "zod";
import { incompatible } from "./normalize";
import { limits, type Piece } from "./model";

const database = "epixodo-bass-guitar-pro";
const related = ["alignments", "attempts", "variants"];
const index = z.int().nonnegative();
const positive = z.int().positive();
const text = z.string().max(160);
const summary = z.object({
  owner: z.string().min(1), id: z.uuid(), revision: positive,
  title: text, artist: text, format: z.int().min(3).max(8), updated: index,
});
export type Entry = z.infer<typeof summary>;
type Key = Pick<Entry, "id" | "revision">;
export type Action = { kind: "list" } | { kind: "open" | "delete"; entry: Entry } | { kind: "save"; piece: Piece };

const schema = summary.omit({ owner: true, updated: true }).extend({
  version: z.literal(1), units: positive, follow: z.boolean(), selected: index.nullable(),
  parts: z.array(z.object({
    track: index.max(limits.tracks - 1), staff: index, name: text, program: z.int(),
    tuning: z.array(z.int()), percussion: z.boolean(), capo: z.int(), transpose: z.int(), issue: text,
  })).min(1),
  bars: z.array(z.object({
    numerator: positive, denominator: positive, length: positive, pickup: z.boolean(), section: text,
    repeatStart: z.boolean(), repeats: index, endings: index, directions: z.array(index),
    tempos: z.array(z.object({ offset: z.int(), bpm: z.number(), linear: z.boolean() })),
  })).min(1).max(limits.bars),
  visits: z.array(z.object({ bar: index, pass: positive, start: index, end: positive, section: text })).min(1).max(limits.visits),
  tempo: z.array(z.object({ start: index, bpm: z.number().positive(), ms: z.number().nonnegative() })),
  warnings: z.array(text),
  events: z.array(z.object({
    kind: z.enum(["attack","hold","rest","unknown","chord"]), part: index, visit: index, voice: index,
    beat: index, note: z.int(), start: index, end: index, midi: index.max(127).nullable(),
    string: z.int().nullable(), fret: z.int().nullable(), origin: index.nullable(), chord: text, effects: z.array(text),
  })).max(limits.events),
});

export function validate(value: unknown, entry: Key): Piece {
  const p = schema.parse(value);
  if (p.id !== entry.id || p.revision !== entry.revision ||
      (p.selected !== null && (!p.parts[p.selected] || p.parts[p.selected].issue || incompatible(p.parts[p.selected]))) ||
      (p.follow && p.tempo[0]?.start !== 0) ||
      p.visits.some((v,i) => v.start !== (p.visits[i-1]?.end ?? 0) || v.end - v.start !== p.bars[v.bar]?.length) ||
      p.events.some((e,i) => !p.parts[e.part] || !p.visits[e.visit] || e.end < e.start ||
        (e.kind === "hold" && (e.origin === null || e.origin >= i || p.events[e.origin]?.kind !== "attack" ||
          p.events[e.origin].part !== e.part)))) throw new Error("Copia no válida");
  return p;
}

export class LibraryError extends Error {}
const stale = () => new LibraryError("La copia cambió en otra pestaña. Actualizá la biblioteca y volvé a abrirla.");

export async function library(owner: string, signal: AbortSignal, action: Action = { kind: "list" }) {
  signal.throwIfAborted();
  if (!owner) throw new LibraryError("Falta la cuenta activa.");
  if (action.kind === "list" && indexedDB.databases &&
      !(await indexedDB.databases()).some(item => item.name === database)) return { entries: [] as Entry[], piece: undefined };
  signal.throwIfAborted();
  return new Promise<{ entries: Entry[]; piece?: Piece }>((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    let tx: IDBTransaction | undefined;
    let ended = false;
    let entries: Entry[] = [];
    let piece: Piece | undefined, cause: unknown;
    function finish(error?: unknown) {
      if (ended) return;
      ended = true;
      signal.removeEventListener("abort", cancel);
      if (error) reject(error);
      else resolve({ entries, piece });
    }
    function cancel() {
      try { tx?.abort(); } catch { /* Already committed. */ }
      finish(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
    request.onblocked = () => finish(new LibraryError("Cerrá las otras pestañas de Bajo y volvé a intentar."));
    request.onerror = () => finish(request.error);
    request.onupgradeneeded = () => {
      if (ended) { request.transaction?.abort(); return; }
      const db = request.result;
      db.createObjectStore("entries", { keyPath: ["owner", "id"] }).createIndex("owner", "owner");
      db.createObjectStore("pieces");
      for (const name of related) {
        db.createObjectStore(name, { keyPath: ["owner", "piece", "id"] }).createIndex("piece", ["owner", "piece"]);
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      if (ended) { db.close(); return; }
      try {
        const write = action.kind === "save" || action.kind === "delete";
        const transaction = db.transaction(["entries", "pieces", ...related], write ? "readwrite" : "readonly");
        tx = transaction;
        db.close();
        transaction.onabort = () => finish(cause || transaction.error || new Error());
        transaction.oncomplete = () => finish();
        const catalog = transaction.objectStore("entries");
        const pieces = transaction.objectStore("pieces");
        // Only fetch the selected score. Compare revisions inside the write transaction.
        const list = catalog.index("owner").getAll(owner);
        list.onsuccess = () => {
          try {
            entries = list.result.map(row => summary.parse(row));
            if (action.kind !== "list") {
              const ref = action.kind === "save" ? action.piece : action.entry;
              const current = entries.find(row => row.id === ref.id);
              if (current ? current.revision !== ref.revision : action.kind !== "save" || ref.revision !== 0) throw stale();
              const key = [owner, ref.id];
              if (action.kind === "open") {
                const read = pieces.get(key);
                read.onsuccess = () => {
                  try { piece = validate(read.result, ref); }
                  catch { cause = new LibraryError("La copia está dañada o es de otra versión."); transaction.abort(); }
                };
              } else {
                entries = entries.filter(row => row.id !== ref.id);
                if (action.kind === "save") {
                  piece = { ...action.piece, revision: ref.revision + 1 };
                  const row = summary.parse({ ...piece, owner, updated: Date.now() });
                  pieces.put(piece, key);
                  catalog.put(row);
                  entries.push(row);
                } else {
                  pieces.delete(key);
                  catalog.delete(key);
                  for (const name of related) {
                    const store = transaction.objectStore(name);
                    const cursor = store.index("piece").openKeyCursor(key);
                    cursor.onsuccess = () => {
                      if (!cursor.result) return;
                      store.delete(cursor.result.primaryKey);
                      cursor.result.continue();
                    };
                  }
                }
              }
            }
            entries.sort((a,b) => b.updated - a.updated);
          } catch (error) { cause = error; transaction.abort(); }
        };
      } catch (error) { db.close(); finish(error); }
    };
  });
}
