import { useEffect, useMemo, useRef, useState } from "react";
import sample from "../../../../public/bass/guia-acordes.json";
import { guides } from "../guides/storage";
import { checkBytes, decodeGuide, type Guide } from "../guides/guide";
import { Preview } from "../guides/preview";
import { canCopy, checked, forPractice, indexCatalog, keyOf, latest, offerAssistant, original, personal, preferredEntry,
  type Assistant, type EditorStart, type Entry, type Practice, type Settings } from "./catalog";
import { problem, readEntry, request } from "./client";
import { Results, type Intent } from "./results";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./search.module.css";

const example = original(sample);
type Page = {items:Entry[];more:boolean;invalid:number};
type Props = {
  video:string; owner:string; session?:number; preferred?:string; settings?:Settings|null;
  edit:(entry:EditorStart)=>void;
  practice?:(next?:Practice)=>void;
  assist?:Assistant;
};

export function Discovery({video,owner,session,preferred,settings,edit,practice,assist}:Props) {
  const [local,setLocal] = useState<Entry[]>();
  const [localError,report] = useState("");
  const [version,refresh] = useState(0);
  const [choice,choose] = useState<string>();
  const [fields,setFields] = useState<{title:string;artist:string}>();
  const [page,setPage] = useState<Page & {number:number}>();
  const [issue,fail] = useState("");
  const [busy,setBusy] = useState(false);
  const [file,setFile] = useState<Guide>();
  const upload = useRef<HTMLInputElement>(null);
  const operation = useRef<AbortController|null>(null);

  useEffect(()=>{
    const controller = new AbortController();
    void guides(owner,controller.signal).then(items=>{
      if (!controller.signal.aborted) { setLocal(items.map(personal)); report(""); }
    }).catch(()=>{
      if (!controller.signal.aborted) { setLocal([]); report("No se pudieron leer tus guías en este navegador."); }
    });
    return ()=>controller.abort();
  },[owner,version]);
  useEffect(()=>()=>operation.current?.abort(),[]);

  const index = useMemo(()=>indexCatalog([...(local ?? []),example,...(page?.items ?? [])]),[local,page]);
  const direct = index.direct(video);
  const identity = direct.find(item=>item.artist && item.origin!=="private");
  const query = fields ?? {title:identity?.title ?? "",artist:identity?.artist ?? ""};
  const title = query.title.trim(), artist = query.artist.trim();
  const alternatives = index.alternatives(video,{title,artist});
  const selected = choice===undefined ? preferredEntry(direct,video,preferred) : direct.find(i=>keyOf(i)===choice);
  const catalog = settings?.catalog;
  const [stale,setStale] = useState("");

  // Reopen the exact revision when moving from a preview to the confirmed video.
  useEffect(()=>{
    if (!session || !practice || !local) return;
    const controller = new AbortController();
    const {signal} = controller;
    async function prepare(session:number) {
      if (!selected?.guide) return;
      const item = selected.origin==="private" ? personal(latest(selected,await guides(owner,signal))) : selected;
      const saved = forPractice(item,video);
      if (saved) return {session,saved,source:item.provider+" · "+item.credit};
    }
    void prepare(session).then(next=>{
      if (!signal.aborted) { practice(next); setStale(""); }
    }).catch(error=>{
      if (!signal.aborted) { practice(undefined); setStale(problem(error)); }
    });
    return ()=>controller.abort();
  },[local,session,practice,selected,owner,video]);

  function resetQuery() {
    operation.current?.abort();
    setBusy(false);
    fail("");
    setPage(undefined);
    if (selected?.origin==="external") choose("");
  }
  async function run(work:(signal:AbortSignal)=>Promise<void>) {
    operation.current?.abort();
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    fail("");
    try { await work(controller.signal); }
    catch (error) { if (!controller.signal.aborted) fail(problem(error)); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }

  function search(number:number) {
    if (!catalog || !(title || artist)) return;
    setFields({title,artist});
    void run(async signal=>{
      const results = await request<Page>(owner,{op:"search",provider:catalog,title,artist,page:number},signal);
      signal.throwIfAborted();
      setPage({...results,number});
    });
  }

  function act(entry:Entry,intent:Intent) {
    void run(async signal=>{
      const saved = entry.origin==="private" ? latest(entry,await guides(owner,signal)) : undefined;
      const item = saved ? personal(saved) : entry.origin==="external" ? await readEntry(owner,entry,signal) : entry;
      signal.throwIfAborted();
      const guide = checked(item);
      if (intent==="read") {
        setPage(old=>old && {...old,items:old.items.map(o=>keyOf(o)===keyOf(item) ? item : o)});
      } else if (intent==="assist") {
        offerAssistant(assist,video,item);
      } else if (saved && guide.videoId===video) {
        edit({video,saved});
      } else {
        if (!canCopy(item)) throw new Error("La fuente no permite guardar una copia independiente.");
        edit({video,sample:guide});
      }
    });
  }

  const list = {video,selected:selected && keyOf(selected),busy,assistant:!!assist,choose,act};
  return <section id="bass-discovery" aria-label="Buscar guías" className={css.search} data-loaded={!!session}>
    <div className={css.heading}>
      <div>
        <p className={base.kicker}>Guías para este video</p>
        <h3 className={ui.panelTitle} role="status">{!local ? "Buscando en este dispositivo…" :
          selected?.guide ? "Guía elegida · "+selected.title :
          direct.length ? direct.length+" para este video · Elegí una guía o tocá solo con el video" :
          "Sin coincidencias para este video"}</h3>
      </div>
      <button className={css.link} onClick={()=>{
        choose(undefined); setLocal(undefined); practice?.(undefined); refresh(v=>v+1);
      }}>Actualizar guías</button>
    </div>
    {local && !direct.length && <p>Buscamos en tus guías y en Epixodo. Podés cargar el video solo, buscar otra versión o crear una guía.</p>}
    {localError && <p role="alert">{localError}</p>}
    {stale && <p role="alert">{stale}</p>}
    {preferred && local && !direct.some(i=>i.origin==="private" && i.id===preferred) &&
      <p role="status">La guía que elegiste ya no está vinculada a este video.</p>}
    {!!direct.length && <Results {...list} items={direct} />}
    <div className={css.actions}>
      <button className={ui.button} onClick={()=>edit({video})}>Crear guía de acordes</button>
      <button className={css.link} disabled={busy} onClick={()=>upload.current?.click()}>Importar guía</button>
      <input hidden ref={upload} type="file" aria-label="Archivo de guía" accept=".json,application/json" onChange={e=>{
        const input = e.target.files?.[0];
        e.target.value="";
        if (!input) return;
        setFile(undefined);
        void run(async signal=>{
          checkBytes(input.size);
          const imported = decodeGuide(await input.arrayBuffer());
          signal.throwIfAborted();
          setFile(imported);
        });
      }}/>
      {assist && <button className={css.link} onClick={()=>offerAssistant(assist,video)}>Asistente de canciones</button>}
    </div>
    {file && <div className={css.imported}>
      <Preview guide={file}/>
      <p>Se abrirá un borrador independiente. Usá material propio o autorizado.</p>
      <div className={css.actions}>
        <button className={ui.button} onClick={()=>edit({video,sample:file})}>Revisar copia en Acordes</button>
        <button className={css.link} onClick={()=>setFile(undefined)}>Cancelar importación</button>
      </div>
    </div>}
    <div className={css.filters}>
      <h3 className={ui.panelTitle}>Buscar por canción</h3>
      <div className={css.inputs}>
        <label className={ui.label}>Título de la canción
          <input className={ui.control} value={query.title} maxLength={120} placeholder="Luces del andén"
            onChange={e=>{resetQuery(); setFields({...query,title:e.target.value});}} />
        </label>
        <label className={ui.label}>Artista
          <input className={ui.control} value={query.artist} maxLength={120} placeholder="Opcional"
            onChange={e=>{resetQuery(); setFields({...query,artist:e.target.value});}} />
        </label>
      </div>
      {!title && !artist && <button className={css.link} onClick={()=>setFields({title:example.title,artist:""})}>
        Ver ejemplo · {example.title}</button>}
      {catalog ? <>
        <p>Al consultar {catalog} se enviarán el título «{title || "sin indicar"}» y el artista «{artist || "sin indicar"}».
          Para abrir una guía se pide su identificador y revisión a esa fuente.</p>
        <div className={css.actions}>
          <button className={ui.button} disabled={busy || !(title || artist)} onClick={()=>search(1)}>Consultar catálogo</button>
          {page && <>
            <button className={css.link} disabled={busy || page.number===1} onClick={()=>search(page.number-1)}>Anterior</button>
            <span>Página {page.number}</span>
            <button className={css.link} disabled={busy || !page.more} onClick={()=>search(page.number+1)}>Siguiente</button>
          </>}
        </div>
      </> : <p>{settings===null ? "No pudimos consultar la configuración de fuentes." :
        settings ? "Sin catálogo externo configurado. La búsqueda es local." : "Comprobando fuentes disponibles…"}</p>}
      {busy && <p role="status">Consultando…</p>}
      {issue && <p role="alert">{issue}</p>}
      {page && page.invalid>0 && <p role="status">Se omitieron {page.invalid} fichas inválidas o sin permiso de consulta.</p>}
      {page && !page.items.length && <p role="status">El catálogo no devolvió fichas disponibles.</p>}
      {(title || artist) && <h4 role="status">{alternatives.length ? "Otras versiones · Requieren revisión" :
        "Sin otras versiones para esta búsqueda"}</h4>}
      {!!alternatives.length && <Results {...list} items={alternatives} />}
    </div>
  </section>;
}
