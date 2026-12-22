"use client";

import { useEffect, useRef, useState } from "react";
import type { Piece } from "./model";
import type { Instruments } from "../instruments";
import ScorePlayer from "./player";
import { importFile } from "./import-file";
import { library, LibraryError, type Action, type Entry } from "./storage";
import Review from "./review";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./room.module.css";

const primary = ui.button + " " + ui.primary;

export default function GuitarPro({ owner, audio }: { owner: string; audio: Instruments }) {
  const [piece, setPiece] = useState<Piece>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [dirty, setDirty] = useState(false);
  const [reading, setReading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closed, setClosed] = useState(false);
  const [message, notify] = useState("");
  const [error, fail] = useState("");
  const lifetime = useRef<AbortController | null>(null);
  const pending = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    const { signal } = controller;
    void library(owner, signal).then(result => {
      if (!signal.aborted) setEntries(result.entries);
    }).catch(() => {
      if (!signal.aborted) fail("No se pudo abrir la biblioteca. Podés usar el modo temporal.");
    });
    function stop() {
      pending.current?.abort();
      controller.abort();
    }
    function forget() {
      stop();
      setPiece(undefined);
      setEntries([]);
      setClosed(true);
    }
    window.addEventListener("epixodo:logout", forget);
    window.addEventListener("pagehide", forget);
    return () => {
      stop();
      window.removeEventListener("epixodo:logout", forget);
      window.removeEventListener("pagehide", forget);
    };
  }, [owner]);

  function cancel() {
    pending.current?.abort();
    setReading(false);
    notify("Lectura cancelada.");
  }

  async function read(file: File) {
    audio.bus.interruptScore();
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setReading(true);
    fail(""); notify("");
    try {
      const result = await importFile(file, controller.signal);
      if (controller.signal.aborted) return;
      setPiece(result);
      setDirty(true);
    } catch (e) {
      if (!controller.signal.aborted) fail(e instanceof Error ? e.message : "No se pudo importar la partitura.");
    } finally {
      if (!controller.signal.aborted) setReading(false);
    }
  }

  async function act(action: Action) {
    if (action.kind === "delete" && !window.confirm(
      "¿Eliminar la copia de «" + action.entry.title + "» y todos sus vínculos, intentos y variantes de este navegador?"
    )) return;
    if (action.kind === "open" || (action.kind === "delete" && piece?.id === action.entry.id)) audio.bus.interruptScore();
    const signal = lifetime.current!.signal;
    setBusy(true);
    fail(""); notify("");
    try {
      const result = await library(owner, signal, action);
      if (signal.aborted) return;
      setEntries(result.entries);
      if (result.piece) { setPiece(result.piece); setDirty(false); }
      if (action.kind === "save") notify("Partitura guardada en este navegador.");
      if (action.kind === "delete") {
        if (piece?.id === action.entry.id) { setPiece(undefined); setDirty(false); }
        notify("Copia eliminada.");
      }
    } catch (e) {
      if (!signal.aborted) fail(e instanceof LibraryError ? e.message :
        e instanceof DOMException && e.name === "QuotaExceededError" ?
        "No queda espacio. Podés seguir revisando la partitura en memoria." :
        "No se pudo completar la operación local. Podés seguir en modo temporal.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  if (closed) return <p role="status">La biblioteca se cerró. Volvé a entrar en Guitar Pro.</p>;
  const locked = busy || reading;
  return <section aria-label="Guitar Pro" className={css.stack}>
    <div className={ui.panel+" "+css.panel}>
      <div className={css.row}>
        <div>
          <h2 className={ui.panelTitle}>Partituras de Guitar Pro</h2>
          <p className={base.caption}>GP3 a GP5 hasta 1.000 compases · GPX y GP hasta 5.000 · máximo 10 MiB</p>
        </div>
        <input hidden type="file" aria-label="Archivo de Guitar Pro" accept=".gp3,.gp4,.gp5,.gpx,.gp"
          ref={input} onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void read(file);
          }} />
        <button className={piece ? ui.button : primary} disabled={busy} onClick={() => input.current?.click()}>
          {piece || reading ? "Elegir otro archivo" : "Elegir archivo"}
        </button>
      </div>
      <p className={base.caption}>Usá partituras propias o autorizadas. El archivo queda en tu dispositivo.
        El modo temporal termina al abrir otra pieza o salir de esta sección.</p>
      {reading && <div className={css.row}><p role="status">Leyendo la partitura…</p>
        <button className={ui.button} onClick={cancel}>Cancelar lectura</button></div>}
      {error && <p role="alert" className={css.error}>{error}</p>}
      {message && <p role="status" className={css.success}>{message}</p>}
      {piece && <>
        <Review key={piece.id+"-"+piece.revision} piece={piece} disabled={locked}
          confirm={selected => { setPiece({ ...piece, selected }); setDirty(true); notify(""); }}>
          <ScorePlayer piece={piece} audio={audio} disabled={locked} />
        </Review>
        <div className={css.row}>
          <p className={base.caption}>{dirty ? "Cambios en memoria. Guardá para volver a abrirlos con tu cuenta." :
            "Guardada solo para tu cuenta en este navegador."}</p>
          <div className={css.actions}>
            <button className={ui.button} disabled={locked} onClick={() => {
              setPiece(undefined); setDirty(false); fail(""); notify("");
            }}>Cerrar partitura</button>
            {dirty && <button className={ui.button} disabled={locked}
              onClick={() => void act({ kind: "save", piece })}>
              {piece.revision ? "Guardar selección" : "Guardar en este navegador"}
            </button>}
          </div>
        </div>
      </>}
    </div>
    <div className={ui.panel+" "+css.panel}>
      <div className={css.row}>
        <h3 className={ui.panelTitle}>Mi biblioteca local</h3>
        <button className={ui.button} disabled={locked} onClick={() => void act({ kind: "list" })}>Actualizar biblioteca</button>
      </div>
      {!entries.length && <p className={base.caption}>Todavía no hay copias guardadas en este navegador.</p>}
      {entries.map(entry => <div key={entry.id} className={css.row}>
        <div><strong>{entry.title}</strong>
          <p className={base.caption}>{entry.artist} · GP{entry.format} · {new Date(entry.updated).toLocaleString("es-AR")} · {entry.id.slice(0,6)}</p>
        </div>
        <div className={css.actions}>
          <button className={ui.button} disabled={locked} onClick={() => void act({ kind: "open", entry })}>Abrir</button>
          <button className={ui.button} disabled={locked} onClick={() => void act({ kind: "delete", entry })}>Eliminar</button>
        </div>
      </div>)}
    </div>
    <a href="/bass/guitar-pro-licenses.txt" target="_blank" rel="noopener" className={base.caption}>♪ alphaTab.net · Licencias</a>
  </section>;
}
