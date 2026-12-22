import { useEffect, useRef, useState, type RefObject } from "react";
import sample from "../../../../public/bass/guia-acordes.json";
import type { VideoSession } from "../youtube/player";
import type { EditorStart } from "../discovery/catalog";
import { checkBytes, decodeGuide, validateGuide, type Guide } from "./guide";
import { guides, type Change, type Saved } from "./storage";
import { download, Preview, Timeline } from "./preview";
import Editor from "./editor";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./guides.module.css";

const example = validateGuide(sample);
const primary = ui.button+" "+ui.primary;
type Props = {
  play:(video:string,id?:string)=>void;
  owner:string; initial?:EditorStart; stopMusic:()=>void;
  playerRef:RefObject<VideoSession|null>; canLeaveRef:RefObject<(() => boolean)|null>;
};
type Selection = {saved?:Saved; video?:string; sample?:Guide};

export default function Guides({owner,initial,play,...controls}:Props) {
  const [items,setItems] = useState<Saved[]>([]);
  const [selection,select] = useState<Selection|undefined>(initial);
  const [preview,setPreview] = useState<Guide>();
  const [busy,setBusy] = useState(false);
  const [available,setAvailable] = useState<boolean>();
  const [closed,close] = useState(false);
  const [notice,notify] = useState("");
  const [error,fail] = useState("");
  const lifetime = useRef<AbortController|null>(null);
  const upload = useRef<HTMLInputElement>(null);

  useEffect(()=>{
    const controller = new AbortController();
    lifetime.current = controller;
    const {signal} = controller;
    void guides(owner,signal).then(list=>{
      if (!signal.aborted) { setItems(list); setAvailable(true); }
    }).catch(()=>{ if (!signal.aborted) setAvailable(false); });
    function forget() {
      controller.abort();
      setItems([]);
      select(undefined);
      setPreview(undefined);
      close(true);
    }
    window.addEventListener("epixodo:logout",forget);
    window.addEventListener("pagehide",forget);
    return ()=>{
      controller.abort();
      window.removeEventListener("epixodo:logout",forget);
      window.removeEventListener("pagehide",forget);
    };
  },[owner]);

  async function read(file:File) {
    const signal = lifetime.current!.signal;
    setBusy(true);
    fail(""); notify("");
    try {
      checkBytes(file.size);
      const guide = decodeGuide(await file.arrayBuffer());
      if (!signal.aborted) setPreview(guide);
    } catch (e) {
      if (!signal.aborted) fail(e instanceof Error ? e.message : "No pudimos leer el archivo.");
    } finally { if (!signal.aborted) setBusy(false); }
  }

  async function commit(change:Change) {
    const signal = lifetime.current!.signal;
    setBusy(true);
    fail(""); notify("");
    try {
      const list = await guides(owner,signal,change);
      if (signal.aborted) return;
      setAvailable(true);
      setItems(list);
      select(undefined);
      setPreview(undefined);
      notify(change.kind==="save" ? "Guía guardada en este navegador." : "Guía eliminada.");
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof DOMException) {
        fail(e.name==="QuotaExceededError" ? "No queda espacio. Exportá la guía antes de liberar espacio y reintentar."
          : "No pudimos guardar en este navegador. Conservá tu trabajo con Exportar.");
      } else fail(e instanceof Error ? e.message : "No pudimos guardar la guía.");
      const list = await guides(owner,signal).catch(()=>null);
      if (list && !signal.aborted) setItems(list);
    } finally { if (!signal.aborted) setBusy(false); }
  }

  function open(next?:Selection) {
    fail(""); notify(""); select(next);
  }
  if (closed) return <p role="status">La biblioteca se cerró. Volvé a entrar en Acordes.</p>;
  return <section aria-label="Guías de acordes" className={css.room}>
    {available===false && <p role="alert">El almacenamiento local no está disponible. Podés editar y exportar tu guía.</p>}
    {notice && <p role="status" className={css.success}>{notice}</p>}
    {selection ? <Editor {...controls} {...selection} busy={busy} error={error}
      cancel={()=>selection.video ? play(selection.video,selection.saved?.id) : open()} save={commit} />
      : preview ? <div className={ui.panel+" "+css.panel}>
        <p className={base.kicker}>Revisá la guía antes de importar</p>
        <Preview guide={preview} />
        <p className={base.caption}>Se guardará una copia independiente. Usá solo material propio o autorizado.</p>
        {error && <p role="alert">{error}</p>}
        <div className={css.row}>
          <button className={primary} disabled={busy} onClick={()=>commit({kind:"save",id:crypto.randomUUID(),revision:0,guide:preview})}>Importar como copia</button>
          <button className={ui.button} disabled={busy} onClick={()=>{setPreview(undefined);fail("");}}>Cancelar</button>
        </div>
      </div> : <>
        <div className={css.spread}>
          <div>
            <p className={base.kicker}>Biblioteca personal</p>
            <h2 className={base.title}>Guías de acordes</h2>
          </div>
          <div className={css.row}>
            <button className={primary} disabled={busy} onClick={()=>open({})}>+ Nueva guía</button>
            <button className={ui.button} disabled={busy} onClick={()=>upload.current?.click()}>Importar guía</button>
            <input hidden ref={upload} type="file" accept=".json,application/json" aria-label="Archivo de guía"
              onChange={e=>{
                const file = e.target.files?.[0];
                e.target.value="";
                if (file) void read(file);
              }} />
          </div>
        </div>
        {error && <p role="alert">{error}</p>}
        {items.length>0 && <ul className={ui.panel+" "+css.list}>
          {items.map((item,i)=><li key={item.id} className={css.spread}>
            <div>
              <h3 className={ui.panelTitle}>{item.guide.title}</h3>
              <p className={base.caption}>{item.guide.source} · {item.guide.sections.length} secc. · Revisión {item.revision}
                {item.guide.videoId && " · YouTube"}</p>
            </div>
            <div className={css.row}>
              <button className={ui.button} disabled={busy} onClick={()=>open({saved:item})}>Abrir guía {i+1}</button>
              {item.guide.videoId && <button className={ui.button} disabled={busy}
                onClick={()=>play(item.guide.videoId!,item.id)}>Tocar con YouTube</button>}
              <button className={ui.button} onClick={()=>download(item.guide)}>Exportar</button>
              <button className={css.link} disabled={busy} onClick={()=>{
                if (window.confirm("¿Eliminar «"+item.guide.title+"» y sus intentos de este navegador?"))
                  void commit({kind:"delete",id:item.id,revision:item.revision});
              }}>Eliminar</button>
            </div>
          </li>)}
        </ul>}
        <div className={ui.panel+" "+css.panel}>
          <p className={base.kicker}>Ejemplo original · {example.title}</p>
          <h3 className={ui.panelTitle}>Marcá cuándo cambia cada acorde</h3>
          <Timeline section={example.sections[1]} />
          <p className={base.caption}>Empezá con el ejemplo o creá tu guía desde cero. Podés escribir los tiempos o marcarlos mientras suena un video.</p>
          <div className={css.row}>
            <button className={ui.button} disabled={busy} onClick={()=>open({sample:example})}>Editar ejemplo</button>
            <a className={css.link} href="/bass/guia-acordes.json" download>Descargar ejemplo JSON</a>
          </div>
        </div>
        <p className={base.caption}>Usá guías propias o autorizadas de hasta 256 KiB. Se guardan para tu cuenta solo en este navegador. Si borrás los datos del sitio, se pierden. Exportalas para conservarlas.</p>
      </>}
  </section>;
}
