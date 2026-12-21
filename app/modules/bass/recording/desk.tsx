import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Instruments } from "../instruments";
import { clock } from "../practice";
import { extension, recordingFormat, type Take } from "./capture";
import { Indicator } from "./indicator";
import { createDeck } from "./player";
import { label } from "./review";
import { takesFor } from "./storage";
import Comparison from "./comparison";
import ui from "../../../components/workspace-screen.module.css";
import css from "./recording.module.css";

const subscribeSupport = ()=>()=>{};
let detected:string|undefined;
const support = ()=>process.env.NEXT_PUBLIC_BASS_RECORDING==="off" ? "" : (detected ??= recordingFormat());
const primary = ui.button+" "+ui.primary;
type Props = {audio:Instruments;owner:string;enabled:boolean;suspended:boolean};

function Consent({audio,begin,cancel}:{audio:Instruments;begin:(processed:boolean,node:AudioNode)=>void;cancel:()=>void}) {
  const {input} = audio;
  const [processed,setProcessed] = useState(false);
  const active = useSyncExternalStore(input.subscribe,()=>input.snapshot().active,()=>"");
  const amp = useSyncExternalStore(input.subscribe,()=>!!input.recordingSource(true),()=>false);
  const node = input.recordingSource(processed);
  return <div className={css.consent}>
    <h3>Grabar desde {active}</h3>
    <p>Para cambiar de fuente, elegí otra entrada arriba. El micrófono puede captar voces y parlantes cercanos. Usá auriculares.</p>
    <div className={css.row} role="group" aria-label="Señal que se grabará">
      <button aria-pressed={!processed} onClick={()=>setProcessed(false)}>Entrada limpia</button>
      <button aria-pressed={processed} disabled={!amp} onClick={()=>setProcessed(true)}>Amplificada</button>
    </div>
    <p>{processed && amp ? "Se graba la salida del amplificador con sus ajustes y volumen." :
      "La entrada limpia no enciende la escucha. Para grabar con efectos, activá el amplificador en Limpio o Saturado con volumen."}</p>
    <p>Hasta 5 minutos o 32 MiB. Solo se guarda en este navegador si elegís conservarla. Al salir de Bajo se pierden las tomas temporales.</p>
    <p>Para comparar con el ejemplo, después de confirmar pulsá «Tocar» o «Escuchar ejercicio» en una lección.</p>
    <div className={css.row}>
      <button className={primary} disabled={!node} onClick={()=>node && begin(processed,node)}>Confirmar grabación</button>
      <button className={ui.button} onClick={cancel}>Cancelar</button>
    </div>
  </div>;
}

export default function RecordingDesk({audio,owner,enabled,suspended}:Props) {
  const {input,capture,bus,stopMusic} = audio;
  const [deck] = useState(()=>createDeck(bus,stopMusic));
  const [closed,close] = useState(false);
  const [preparing,prepare] = useState(false);
  const [open,expand] = useState(false);
  const [temporary,setTemporary] = useState<Take[]>([]);
  const [saved,setSaved] = useState<Take[]>([]);
  const [selection,choose] = useState<string[]>([]);
  const [remove,confirm] = useState("");
  const [error,fail] = useState("");
  const [notice,notify] = useState("");
  const [saving,busy] = useState(false);
  const [available,storage] = useState(true);
  const panel = useRef<HTMLElement>(null);
  const lifetime = useRef<AbortController|null>(null);
  const urls = useRef(new Set<string>());
  const selected = useSyncExternalStore(input.subscribe,()=>input.snapshot().selected,()=>"");
  const ready = useSyncExternalStore(input.subscribe,()=>!!input.recordingSource(false),()=>false);
  const format = useSyncExternalStore(subscribeSupport,support,()=>"");
  const state = useSyncExternalStore(capture.subscribe,capture.snapshot,capture.snapshot);
  const recording = state.phase==="recording" || state.phase==="finishing";
  const items = [...temporary,...saved];
  const a = items.find(t=>t.id===selection[0]);
  const b = items.find(t=>t.id===selection[1]);

  useEffect(()=>{
    const controller = new AbortController();
    const {signal} = controller;
    lifetime.current = controller;
    const links = urls.current;
    const unwatch = deck.watch();
    void takesFor(owner,signal).then(rows=>{
      if (!signal.aborted) setSaved(rows);
    }).catch(()=>{ if (!signal.aborted) storage(false); });
    function release() {
      controller.abort();
      unwatch();
      capture.cancel();
      deck.clear();
      links.forEach(url=>URL.revokeObjectURL(url));
      links.clear();
    }
    function forget() {
      release();
      close(true);
      setTemporary([]);
      setSaved([]);
      choose([]);
    }
    function hide() { if (document.hidden) { deck.pause(); prepare(false); } }
    window.addEventListener("epixodo:logout",forget);
    window.addEventListener("pagehide",forget);
    document.addEventListener("visibilitychange",hide);
    return ()=>{
      window.removeEventListener("epixodo:logout",forget);
      window.removeEventListener("pagehide",forget);
      document.removeEventListener("visibilitychange",hide);
      release();
    };
  },[capture,deck,owner]);

  useEffect(()=>{
    if (!recording && !temporary.length) return;
    function warn(event:BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[recording,temporary.length]);

  useEffect(()=>{ if (suspended) deck.pause(); },[suspended,deck]);
  if (closed || suspended) return null;

  function listen(first?:Take,second?:Take) {
    choose([first?.id ?? "",second?.id ?? ""]);
    confirm("");
    if (first) void deck.select({take:first,example:false});
    else deck.clear();
  }
  function start(processed:boolean,node:AudioNode) {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted) return;
    prepare(false);
    expand(false);
    deck.clear();
    confirm("");
    notify("");
    fail("");
    capture.start(processed,node,take=>{
      if (signal.aborted) return;
      setTemporary(list=>[take,...list]);
      expand(true);
      listen(take,a ?? items[0]);
      if (!capture.snapshot().message && !document.hidden && !document.querySelector("dialog[open]"))
        requestAnimationFrame(()=>panel.current?.scrollIntoView({block:"start"}));
    });
  }
  function download(take:Take) {
    const url = URL.createObjectURL(take.audio);
    urls.current.add(url);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bajo-"+new Date(take.date).toISOString().replaceAll(":","-")+"."+extension(take.audio.type);
    link.click();
    window.setTimeout(()=>{ if (urls.current.delete(url)) URL.revokeObjectURL(url); },5000);
  }
  async function change(take:Take,erase:boolean) {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || saving) return;
    const local = saved.some(t=>t.id===take.id);
    fail(""); notify(""); busy(true);
    try {
      if (local || !erase) {
        const rows = await takesFor(owner,signal,erase ? {remove:take.id} : {save:take});
        if (signal.aborted) return;
        setSaved(rows);
      }
      setTemporary(list=>list.filter(t=>t.id!==take.id));
      if (erase) {
        deck.clear();
        const rest = items.filter(t=>t.id!==take.id);
        listen(rest[0],rest[1]);
        notify("Toma eliminada. Los archivos exportados se conservan fuera de Epixodo.");
      } else notify("Toma guardada en este navegador.");
    } catch {
      if (!signal.aborted) fail(erase ? "No se pudo eliminar la toma. Volvé a intentarlo." :
        "No se pudo guardar. Revisá el espacio disponible. La toma sigue en memoria y podés exportarla.");
    } finally { if (!signal.aborted) busy(false); }
  }

  return <section ref={panel} className={css.desk} aria-label="Grabación de práctica">
    <Indicator capture={capture} />
    <div className={css.row}>
      <h2>Grabaciones</h2>
      {enabled && !recording && <button className={ui.button+" "+css.record} disabled={!format || !ready || saving}
        aria-expanded={preparing} onClick={()=>{prepare(!preparing);deck.clear();expand(false);confirm("");}}>
        Grabar toma</button>}
      <button className={css.link} disabled={recording || saving} aria-expanded={open} onClick={()=>{
        prepare(false);
        if (open) deck.clear();
        else listen(a ?? items[0],b ?? items.find(t=>t.id!==(a ?? items[0])?.id));
        expand(!open);
      }}>Mis tomas ({items.length})</button>
      {recording && <span>Al salir se perderá la toma.</span>}
      {!recording && !format && <span>Grabación no disponible en este navegador. Podés seguir practicando y exportar tomas.</span>}
      {!recording && enabled && format && !ready && <span>Conectá tu bajo para grabar.</span>}
      {!!temporary.length && <span className={css.warn}>Sin guardar · {temporary.length}. Se pierden al salir de Bajo.</span>}
    </div>
    {enabled && ready && preparing && <Consent key={selected} audio={audio} begin={start} cancel={()=>prepare(false)} />}
    {state.message && <p role="status" className={css.warn}>{state.message}</p>}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className={css.warn}>{error}</p>}
    {open && <>
      <p className={css.hint}>Solo en este navegador y para esta cuenta. Si borrás los datos del sitio se pierden.
        En equipos compartidos, otras personas podrían acceder a los archivos locales. Exportá y eliminá tus tomas.</p>
      {!available && <p role="alert">Almacenamiento local no disponible. Exportá las tomas antes de salir.</p>}
      {!items.length && <p>Todavía no hay tomas. Conectá una entrada y elegí «Grabar toma».</p>}
      {a && <Comparison deck={deck} a={a} b={b} />}
      <div className={css.list}>
        {items.map(take=>{
          const local = saved.includes(take);
          const date = new Date(take.date).toLocaleString("es-AR");
          return <article key={take.id}>
            <div>
              <h3>{label(take)}</h3>
              <p className={css.hint}>{date} · {clock(Math.floor(take.duration))}.{Math.floor(take.duration*10)%10} · {extension(take.audio.type).toUpperCase()} · {local ? "Guardada" : "Temporal"}</p>
            </div>
            <div className={css.row}>
              <button aria-pressed={a===take} disabled={saving} onClick={()=>listen(take,b===take ? a : b)}>A</button>
              <button aria-pressed={b===take} disabled={saving || a===take} onClick={()=>listen(a,take)}>B</button>
              {!local && <button className={ui.button} disabled={saving || !available} onClick={()=>void change(take,false)}>Guardar toma</button>}
              <button className={css.link} onClick={()=>download(take)}>Exportar</button>
              <button className={css.link} disabled={saving} onClick={()=>confirm(take.id)}>{local ? "Eliminar" : "Descartar"}</button>
            </div>
            {remove===take.id && <div className={css.row}>
              <p>¿Eliminar la toma y sus datos? Los archivos exportados quedan fuera de Epixodo.</p>
              <button className={ui.button} disabled={saving} onClick={()=>confirm("")}>Cancelar</button>
              <button className={ui.button} disabled={saving} onClick={()=>void change(take,true)}>Confirmar eliminación</button>
            </div>}
          </article>;
        })}
      </div>
    </>}
  </section>;
}
