import { useEffect, useRef, useState, type RefObject } from "react";
import { videoId } from "../youtube/link";
import { VideoScreen } from "../youtube/room";
import type { VideoSession } from "../youtube/player";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./guides.module.css";
import { GuideError, maxSections, validateSections, type Guide } from "./guide";
import { draftOf, emptyPart, finishDraft, ms, sectionOf, type Draft, type Part } from "./draft";
import { download, Preview } from "./preview";
import { MarkEditor, TimeField } from "./marks";
import type { Change, Saved } from "./storage";

type Props = {
  saved?:Saved; sample?:Guide; video?:string; busy:boolean; error:string;
  playerRef:RefObject<VideoSession|null>; canLeaveRef:RefObject<(() => boolean)|null>;
  stopMusic:()=>void; save:(change:Change)=>void; cancel:()=>void;
};
const primary = ui.button+" "+ui.primary;

function useGuard(canLeaveRef:Props["canLeaveRef"], dirty:boolean, busy:boolean) {
  useEffect(()=>{
    function leave() {
      return !busy && (!dirty || window.confirm("¿Descartar los cambios sin guardar de la guía?"));
    }
    function warn(e:BeforeUnloadEvent) {
      if (dirty || busy) { e.preventDefault(); e.returnValue = true; }
    }
    function navigate(e:MouseEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button!==0) return;
      const link = e.target instanceof Element && e.target.closest("a[href]");
      if (link instanceof HTMLAnchorElement && !link.target && !link.hasAttribute("download") &&
          link.pathname!==location.pathname && !leave()) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    canLeaveRef.current = leave;
    window.addEventListener("beforeunload",warn);
    document.addEventListener("click",navigate,true);
    return ()=>{
      canLeaveRef.current = null;
      window.removeEventListener("beforeunload",warn);
      document.removeEventListener("click",navigate,true);
    };
  },[canLeaveRef,dirty,busy]);
}

function inspect(draft:Draft, active:number) {
  try { return {guide:finishDraft(draft)}; }
  catch (e) {
    // Keep the active timeline useful while the title or other sections are unfinished.
    const problem = e instanceof GuideError ? e : new GuideError("Revisá la guía.");
    try { return {problem,local:validateSections([sectionOf(draft.sections[active])])[0]}; }
    catch { return {problem}; }
  }
}

export default function Editor({saved,sample,video,playerRef,canLeaveRef,stopMusic,busy,error,save,cancel}:Props) {
  const [original] = useState(()=>draftOf(saved?.guide ?? sample,video));
  const [draft,update] = useState(original);
  const [section,select] = useState(0);
  const [link,setLink] = useState(video || original.videoId ? "https://youtu.be/"+(video ?? original.videoId) : "");
  const [reviewed,review] = useState(false);
  const [session,load] = useState(0);
  const [checking,check] = useState(false);
  const [show,showPreview] = useState(false);
  const alerts = useRef<HTMLParagraphElement>(null);
  const id = videoId(link);
  const invalid = !!link.trim() && !id;
  const replacing = original.videoId!==id && (!!original.videoId || !!sample || !!saved);
  const pending = replacing && !reviewed;
  const part = draft.sections[section];
  const {guide,problem,local} = inspect({...draft,videoId:id},section);
  const message = invalid ? "Revisá el enlace HTTPS de YouTube o dejalo vacío." :
    pending ? "Confirmá que revisaste los tiempos para cambiar la referencia." : problem?.message;
  useGuard(canLeaveRef, draft!==original || original.videoId!==id || invalid, busy);

  useEffect(()=>{
    if (error) alerts.current?.scrollIntoView({block:"center"});
  },[error]);

  function changePart(next:Part) {
    update({...draft,sections:draft.sections.map((item,i)=>i===section ? next : item)});
  }
  function changeLink(value:string) {
    load(0);
    review(false);
    setLink(value);
  }
  function submit(action:"save"|"copy"|"export"|"preview") {
    check(true);
    if (!guide || message) {
      if (!invalid && !pending && problem?.section!==undefined) select(problem.section);
      requestAnimationFrame(()=>alerts.current?.focus());
      return;
    }
    if (action==="export") return download(guide);
    if (action==="preview") return showPreview(!show);
    const item = action==="save" ? saved : undefined;
    save({kind:"save",id:item?.id ?? crypto.randomUUID(),revision:item?.revision ?? 0,guide});
  }
  function addSection() {
    const previous = draft.sections.at(-1)!;
    if (!(ms(previous.end)>ms(previous.start))) {
      select(draft.sections.length-1);
      check(true);
      requestAnimationFrame(()=>alerts.current?.focus());
      return;
    }
    update({...draft,sections:[...draft.sections,emptyPart(previous.end,"Sección "+(draft.sections.length+1))]});
    select(draft.sections.length);
    check(false);
  }

  return <fieldset className={css.room} disabled={busy}>
    <div className={css.spread}>
      <div>
        <p className={base.kicker}>Guías de acordes · {saved ? "Revisión "+saved.revision : "Borrador"}</p>
        <h2 className={base.title}>{saved?.guide.title ?? "Nueva guía"}</h2>
      </div>
      <div className={css.row}>
        <button className={css.link} onClick={()=>{if (video || canLeaveRef.current?.()!==false) cancel();}}>Descartar y volver</button>
        <button className={ui.button} onClick={()=>submit("export")}>Exportar</button>
        <button className={primary} onClick={()=>submit("save")}>{busy ? "Guardando…" : "Guardar guía"}</button>
      </div>
    </div>
    <div className={css.columns}>
      <div className={ui.panel+" "+css.panel}>
        <label className={ui.label}>Título
          <input className={ui.control} value={draft.title} maxLength={120} placeholder="Nombre de la canción"
            onChange={e=>update({...draft,title:e.target.value})} />
        </label>
        <label className={ui.label}>Procedencia
          <input className={ui.control} value={draft.source} maxLength={120} placeholder="Ej. Arreglo propio"
            onChange={e=>update({...draft,source:e.target.value})} />
        </label>
        <div className={css.divider}>
          <label className={ui.label}>Video de YouTube (opcional)
            <input className={ui.control} type="text" inputMode="url" autoComplete="off" placeholder="https://youtu.be/…"
              value={link} aria-invalid={invalid} onChange={e=>changeLink(e.target.value)} />
          </label>
          {invalid && <p role="alert">Pegá el enlace HTTPS de un video de YouTube.</p>}
          {replacing && <div className={css.review}>
            <p>{original.videoId ? "La referencia anterior es "+original.videoId+"." : "La guía no tenía video."} Revisá los tiempos antes de guardar esta versión.</p>
            <label><input type="checkbox" checked={reviewed} onChange={e=>review(e.target.checked)} /> Revisé la alineación y confirmo el cambio</label>
            <button className={css.link} onClick={()=>changeLink(original.videoId ? "https://youtu.be/"+original.videoId : "")}>Cancelar cambio de video</button>
          </div>}
          {id && <>
            <p className={base.caption}>Cargar el video comparte tu IP y el origen del sitio con YouTube. Consultá los{" "}
              <a className="underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">términos</a> y la{" "}
              <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener">privacidad</a>.
            </p>
            <button className={ui.button} onClick={()=>{stopMusic();load(session ? 0 : 1);}}>
              {session ? "Cerrar video" : "Cargar video"}
            </button>
          </>}
        </div>
        <div className={css.divider}>
          <label className={ui.label}>Sección activa
            <select aria-label="Sección activa" className={ui.control} value={section} onChange={e=>select(Number(e.target.value))}>
              {draft.sections.map((item,i)=><option key={item.id} value={i}>{i+1}. {item.name} · {item.start}</option>)}
            </select>
          </label>
          <label className={ui.label}>Nombre de la sección
            <input className={ui.control} maxLength={120} value={part.name} onChange={e=>changePart({...part,name:e.target.value})}/>
          </label>
          <div className={css.pair}>
            <TimeField label="Inicio de sección" value={part.start} set={start=>changePart({...part,start})}/>
            <TimeField label="Fin de sección" value={part.end} set={end=>changePart({...part,end})}/>
          </div>
          <button className={ui.button} disabled={draft.sections.length>=maxSections} onClick={addSection}>+ Agregar sección</button>
          {draft.sections.length>1 && <button className={css.link} onClick={()=>{
            if (!window.confirm("¿Quitar esta sección con todas sus marcas?")) return;
            update({...draft,sections:draft.sections.filter((_,i)=>i!==section)});
            select(Math.max(0,section-1));
          }}>Quitar sección</button>}
        </div>
      </div>
      <div className={css.detail}>
        {session>0 && id && <VideoScreen key={session} playerRef={playerRef} stopMusic={stopMusic} video={id}
          session={session} retry={()=>load(session+1)} />}
        <MarkEditor key={part.id} part={part} change={changePart} playerRef={playerRef} withVideo={!!session}
          section={guide?.sections[section] ?? local} issue={problem?.section===section ? problem : undefined} />
        <p tabIndex={-1} ref={alerts} role="alert" className={css.alert}>{checking && message ? message : error}</p>
        <div className={css.row}>
          <button className={ui.button} onClick={()=>show ? showPreview(false) : submit("preview")}>{show ? "Ocultar vista previa" : "Vista previa completa"}</button>
          {saved && <button className={ui.button} onClick={()=>submit("copy")}>Guardar como copia</button>}
          <button className={primary} onClick={()=>submit("save")}>Guardar y volver</button>
        </div>
        {show && guide && !message && <div className={ui.panel+" "+css.panel}><Preview guide={guide}/></div>}
        <p className={base.caption}>Solo se guardan los datos de la guía en este navegador. Exportá una copia antes de borrar los datos del sitio.</p>
      </div>
    </div>
  </fieldset>;
}
