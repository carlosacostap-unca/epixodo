import { useEffect, useMemo, useRef, useState } from "react";
import type { Instruments } from "../instruments";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./songs.module.css";
import { checkSize, decodeSong, difficulties, matches, normalized, serializeSong, type Song } from "./score";
import { duplicate, DuplicateSong, itemsFor, library, ratingKey, ratings, type Item, type Rating } from "./library";
import SongPlayer from "./song-player";

function download(song:Song) {
  const url = URL.createObjectURL(new Blob([serializeSong(song)],{type:"application/json;charset=utf-8"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = song.title+".json";
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function Assessments({item,disabled,rate}:{
  item:Item; disabled:boolean; rate:(section:string|null,value:Rating)=>void;
}) {
  const sections = [...new Set(item.song.order)].map(id=>item.song.sections.find(s=>s.id===id)!);
  return <fieldset className={css.ratings} disabled={disabled}>
    <legend className={ui.panelTitle}>¿Cómo te salió?</legend>
    <p className={base.caption}>Las repeticiones comparten el avance de su sección. Evaluá la obra completa por separado.</p>
    <div>{[null,...sections].map(part=>{
      const key = ratingKey(part?.id ?? null);
      const value = item.progress[key] ?? "pending";
      return <label key={key} data-done={value==="learned"}>
        <span>{part?.name ?? "Obra completa"}</span>
        <select className={ui.control} value={value} aria-label={"Evaluar "+(part?.name ?? "obra completa")}
          onChange={e=>rate(part?.id ?? null,e.target.value as Rating)}>
          {Object.entries(ratings).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </label>;
    })}</div>
  </fieldset>;
}

type Change = NonNullable<Parameters<typeof library>[2]>;
const primary = ui.button+" "+ui.primary;

export default function SongLibrary({owner,audio,openGuides}:{owner:string;audio:Instruments;openGuides:()=>void}) {
  const [items,setItems] = useState<Item[]>(()=>itemsFor(owner,[]));
  const [selection,choose] = useState(()=>items[0].id);
  const [query,search] = useState("");
  const [style,setStyle] = useState("");
  const [level,setLevel] = useState("");
  const [preview,show] = useState<Song>();
  const [deleting,confirmDelete] = useState(false);
  const [local,setLocal] = useState<"loading"|"ready"|"unavailable">("loading");
  const [saving,setSaving] = useState(false);
  const [reading,setReading] = useState(false);
  const [closed,close] = useState(false);
  const [error,fail] = useState("");
  const [notice,notify] = useState("");
  const reader = useRef<FileReader|null>(null);
  const lifetime = useRef<AbortController|null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const warning = useRef<HTMLParagraphElement>(null);
  const {stopMusic} = audio;

  useEffect(()=>{
    if (error) warning.current?.scrollIntoView({block:"center"});
  },[error]);

  useEffect(()=>{
    const controller = new AbortController();
    lifetime.current = controller;
    void library(owner,controller.signal).then(list=>{
      if (controller.signal.aborted) return;
      setItems(list);
      setLocal("ready");
    }).catch(()=>{
      if (!controller.signal.aborted) setLocal("unavailable");
    });
    function release() {
      controller.abort();
      reader.current?.abort();
      stopMusic();
    }
    function forget() {
      release();
      close(true);
      show(undefined);
      setItems([]);
    }
    window.addEventListener("epixodo:logout",forget);
    window.addEventListener("pagehide",forget);
    return ()=>{
      window.removeEventListener("epixodo:logout",forget);
      window.removeEventListener("pagehide",forget);
      release();
    };
  },[owner,stopMusic]);

  const visible = useMemo(()=>items.filter(item=>matches(item.song,query,style,level)),[items,query,style,level]);
  const duplicateFound = useMemo(()=>preview && duplicate(items,preview),[items,preview]);
  const genres = useMemo(()=>new Map(items.map(p=>[normalized(p.song.style),p.song.style])),[items]);
  if (closed) return <p role="status">Se cerró la biblioteca. Volvé a entrar para consultar tus piezas.</p>;
  const selected = visible.find(p=>p.id===selection) ?? visible[0];
  const song = preview ?? selected?.song;
  const busy = saving || reading;
  const writable = local==="ready" && !busy;
  function resetFilters() {
    search(""); setStyle(""); setLevel("");
  }
  function stop() {
    stopMusic();
    confirmDelete(false);
    notify("");
    fail("");
  }
  function focusSong() {
    requestAnimationFrame(()=>{
      title.current?.focus({preventScroll:true});
      if (window.matchMedia("(max-width: 60rem)").matches)
        title.current?.scrollIntoView({block:"start"});
    });
  }
  function read(file:File) {
    stop();
    try { checkSize(file.size); }
    catch { fail("El archivo supera el límite de 256 KiB."); return; }
    const task = new FileReader();
    reader.current = task;
    setReading(true);
    task.onload = ()=>{
      if (lifetime.current?.signal.aborted) return;
      try {
        const candidate = decodeSong(task.result as ArrayBuffer);
        show(candidate);
        focusSong();
      } catch (e) { fail(e instanceof Error ? e.message : "No se pudo abrir la pieza."); }
    };
    task.onerror = ()=>fail("No se pudo leer el archivo. Elegí otra copia.");
    task.onloadend = ()=>{
      reader.current = null;
      if (!lifetime.current?.signal.aborted) setReading(false);
    };
    task.readAsArrayBuffer(file);
  }

  async function save(change:Change) {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || !writable) return;
    setSaving(true); fail(""); notify("");
    if (change.kind!=="rate") stopMusic();
    try {
      const list = await library(owner,signal,change);
      if (signal.aborted) return;
      setItems(list);
      if (change.kind==="import") {
        resetFilters();
        choose(change.id);
        show(undefined);
        notify("Pieza guardada en este navegador.");
      } else if (change.kind==="remove") {
        confirmDelete(false);
        choose(list[0].id);
        resetFilters();
        notify("Se eliminaron la pieza y su avance local.");
      } else notify("Autoevaluación guardada en este navegador.");
    } catch (e) {
      if (signal.aborted) return;
      if (e instanceof DuplicateSong) {
        fail(e.message);
        const list = await library(owner,signal).catch(()=>null);
        if (list && !signal.aborted) setItems(list);
      } else if (e instanceof DOMException && e.name==="QuotaExceededError") {
        fail("No queda espacio en este navegador. Exportá una copia y liberá espacio antes de reintentar.");
      } else fail("No se pudo guardar el cambio. Los datos anteriores se conservan. Podés exportar la pieza.");
    } finally { if (!signal.aborted) setSaving(false); }
  }

  return <section aria-label="Biblioteca de canciones" className={css.layout}>
    <aside className={ui.panel+" "+css.shelf}>
      <h2 className={ui.panelTitle}>Biblioteca de canciones</h2>
      <p className={base.caption}>Ensayá por partes. El tiempo y los logros del curso se mantienen aparte.</p>
      <div className={css.tools+" "+css.imports}>
        <button className={ui.button} disabled={busy} onClick={openGuides}>Guías de acordes</button>
        <label className={ui.button+" "+css.upload}>
          Importar JSON
          <input type="file" accept=".json,application/json" aria-label="Importar JSON" disabled={busy || !!preview}
            onChange={e=>{
              const file = e.target.files?.[0];
              e.target.value="";
              if (file) read(file);
            }} />
        </label>
        <a className={css.link} href="/bass/plantilla.json" download>Plantilla JSON v1</a>
      </div>
      <div className={css.help}>
        <p className={base.caption}>Hasta 256 KiB y 256 compases con repeticiones. Usá material propio o autorizado.</p>
        <p className={base.caption}>Tus importaciones y avances quedan en este navegador para tu cuenta. Si borrás sus datos, se pierden. Exportá tus piezas para conservarlas.</p>
      </div>
      {reading && <button className={css.link} onClick={()=>reader.current?.abort()}>Cancelar lectura</button>}
      {local==="unavailable" && <p role="alert" className={css.warning}>Almacenamiento local no disponible. Podés ensayar el catálogo y previsualizar archivos sin guardarlos.</p>}
      <fieldset className={css.filters} disabled={busy || !!preview}>
        <label>Buscar por título
          <input type="search" className={ui.control} value={query} onChange={e=>{stop();search(e.target.value);}} />
        </label>
        <label>Estilo
          <select className={ui.control} aria-label="Estilo" value={style} onChange={e=>{stop();setStyle(e.target.value);}}>
            <option value="">Todos</option>
            {[...genres].map(([id,name])=><option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <label>Dificultad
          <select className={ui.control} aria-label="Dificultad" value={level} onChange={e=>{stop();setLevel(e.target.value);}}>
            <option value="">Todas</option>
            {difficulties.map(d=><option key={d} value={d}>{d[0].toUpperCase()+d.slice(1)}</option>)}
          </select>
        </label>
        <div className={css.row}>
          <span>{visible.length} de {items.length} piezas</span>
          <button className={css.link} onClick={()=>{stop();resetFilters();}}>Quitar filtros</button>
        </div>
      </fieldset>
      <nav aria-label="Piezas" className={css.list}>
        {visible.map(item=><button key={item.id} aria-current={!preview && item===selected}
          disabled={busy || !!preview} onClick={()=>{stop();choose(item.id);focusSong();}}>
          <b>{item.song.title}</b>
          <span>{item.song.style} · {item.song.difficulty} · {item.song.bpm} BPM</span>
          <small>{item.personal ? "Importada · "+item.id.slice(-6) : "Epixodo"}{item.progress.whole==="learned" && " · ✓ Lograda"}</small>
        </button>)}
      </nav>
    </aside>
    <div className={css.detail}>
      {error && <p ref={warning} className={css.warning} role="alert">{error}</p>}
      {notice && <p className={css.notice} role="status">{notice}</p>}
      {!song ? <div className={ui.panel+" p-5"}><h3 className={ui.panelTitle}>Sin coincidencias</h3>
        <p className={base.caption}>Cambiá la búsqueda o quitá los filtros.</p></div> :
        <article className={ui.panel+" "+css.piece}>
          <header className={css.head}>
            <p className={base.kicker}>{preview ? "Vista previa · Sin guardar" :
              selected.personal ? "Importación personal · "+selected.id.slice(-6) : "Composición original de Epixodo"}</p>
            <h2 ref={title} tabIndex={-1} className={base.title}>{song.title}</h2>
            <p className={css.meta}>{song.style} · {song.difficulty} · {song.key} · {song.bpm} BPM</p>
            <div className={css.tools}>
              {preview && <>
                <button className={primary} disabled={!writable} onClick={()=>{
                  const id = "local-"+Date.now()+"-"+crypto.getRandomValues(new Uint32Array(2)).join("-");
                  void save({kind:"import",id,song:preview,copy:!!duplicateFound});
                }}>{duplicateFound ? "Guardar como copia" : "Confirmar importación"}</button>
                <button className={ui.button} disabled={saving} onClick={()=>{stop();show(undefined);}}>Cancelar</button>
              </>}
              <button className={css.link} onClick={()=>download(song)}>Exportar JSON</button>
              {!preview && selected.personal && !deleting &&
                <button className={css.link} disabled={!writable} onClick={()=>{stop();confirmDelete(true);}}>Eliminar pieza</button>}
            </div>
            {duplicateFound && <p className={base.caption}>Esta pieza ya existe. Si guardás una copia tendrá su propio avance.</p>}
            {deleting && <div className={css.warning}>
              <p>¿Eliminar «{song.title}» y su avance de este navegador? Podés exportar la pieza antes de confirmar.</p>
              <div className={css.tools}>
                <button className={ui.button} disabled={saving} onClick={()=>confirmDelete(false)}>Cancelar</button>
                <button className={ui.button} disabled={!writable} onClick={()=>void save({
                  kind:"remove",id:selected.id,revision:selected.revision,
                })}>Confirmar eliminación</button>
              </div>
            </div>}
          </header>
          <SongPlayer key={preview ? "preview" : selected.id} song={song} audio={audio} />
          {!preview && <Assessments item={selected} disabled={!writable || deleting} rate={(section,value)=>void save({
            kind:"rate",id:selected.id,revision:selected.revision,section,value,
          })} />}
        </article>}
    </div>
  </section>;
}
