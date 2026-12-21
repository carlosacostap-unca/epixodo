import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { guides, type Saved } from "../guides/storage";
import { ms, time } from "../guides/draft";
import { TimeField } from "../guides/marks";
import { describe, Neck, useReducedMotion, ViewOptions } from "../tablature";
import { begin, cueIndex, cursor, follow, limits, score, type Cue, type Loop } from "./follow";
import type { VideoSession, VideoSnapshot } from "./player";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import tab from "../tablature.module.css";
import css from "./room.module.css";

type Transport = {
  sample:VideoSnapshot;
  playerRef:RefObject<VideoSession|null>;
  frame:RefObject<HTMLDivElement|null>;
};

export function GuidePicker({owner,video,preferred,review,...transport}:Transport & {
  owner:string; video:string; preferred?:string; review:()=>void;
}) {
  const [matches,setMatches] = useState<Saved[]>();
  const [failed,setFailed] = useState(false);
  const [choice,choose] = useState(preferred);
  useEffect(()=>{
    const controller = new AbortController();
    guides(owner,controller.signal).then(items=>{
      if (!controller.signal.aborted) setMatches(items.filter(item=>item.guide.videoId===video));
    }).catch(()=>{ if (!controller.signal.aborted) setFailed(true); });
    return ()=>controller.abort();
  },[owner,video]);

  const current = choice===undefined && matches?.length===1 ? matches[0] : matches?.find(item=>item.id===choice);
  const {sample} = transport;
  const verified = sample.video===video;
  const problem = !verified ? "El reproductor no confirma este video. Volvé a cargar el enlace para seguir la guía."
    : failed ? "No se pudieron leer tus guías locales."
    : !matches ? "Buscando tus guías…"
    : !matches.length ? "No hay guías para este video. Podés tocar sin guía o revisar el enlace en Acordes."
    : choice && !current ? "La guía elegida ya no coincide con este video." : "";
  return <div className={css.picker} data-guided={!!current && verified}>
    {verified && !!matches?.length && <label className={css.choose}>
      Guía de Epixodo
      <select aria-label="Guía de Epixodo" className={ui.control+" px-2"} value={current?.id ?? ""} onChange={e=>choose(e.target.value)}>
        <option value="">Solo video</option>
        {matches.map(({guide,id},i)=><option key={id} value={id}>{i+1} · {guide.title}</option>)}
      </select>
    </label>}
    {problem && <p role="status" className={base.caption}>{problem}</p>}
    {!current && matches && <button className={css.back} onClick={review}>Revisar en Acordes</button>}
    {verified && current && <PlayAlong key={current.id} saved={current} {...transport} />}
  </div>;
}

function label(cue?:Cue) {
  return cue?.chord ? cue.chord.symbol+" · "+cue.chord.label : cue?.chord===null ? "Apagá las cuerdas" : "Sin guía";
}

// Leave enough space on both sides of the cursor for four fully visible columns.
const columnWidth = 21;
function Strip({sample,cues,offset,still,loop}:{
  sample:VideoSnapshot; cues:Cue[]; offset:number; still:boolean; loop?:Loop;
}) {
  const belt = useRef<HTMLDivElement>(null);
  const waiting = loop && loop.phase!=="inside";
  const [index,setIndex] = useState(()=>cueIndex(cues,cursor(sample,sample.at,offset)));
  const active = !waiting && Number.isFinite(sample.seconds) && sample.state!=="loading";
  useLayoutEffect(()=>{
    if (!active) return;
    let frame:number;
    const paint = () => {
      const now = performance.now();
      const visual = cursor(sample,now,offset);
      const position = loop ? Math.max(loop.start,Math.min(loop.end-1,visual)) : visual;
      const i = cueIndex(cues,position);
      if (index!==i) setIndex(i);
      const cue = cues[i];
      if (belt.current && cue) {
        const start = loop ? Math.max(loop.start,cue.start) : cue.start;
        const end = loop ? Math.min(loop.end,cue.end) : cue.end;
        const fraction = (position-start)/(end-start);
        belt.current.style.transform = still ? "" : "translateX("+(-fraction*columnWidth)+"%)";
      }
      if (sample.state==="playing" && now-sample.at<200) frame=requestAnimationFrame(paint);
    };
    paint();
    return ()=>cancelAnimationFrame(frame);
  },[active,cues,index,loop,offset,sample,still]);

  const visible = active ? cues.slice(index,index+4).filter(c=>!loop || c.start<loop.end) : [];
  const current = visible[0];
  const next = visible[1] ?? (active && loop?.repeat ? cues[cueIndex(cues,loop.start)] : undefined);
  const message = waiting ? "Esperá el inicio" : !active ? "Esperando el video" : label(current);
  return <>
    <div className={css.targets} aria-live="polite" aria-atomic="true">
      <div><small>Ahora{current?.section && " · "+current.section}</small>
        <strong>{message}</strong>
        {current?.note && <span>{describe(current.note)}</span>}
      </div>
      <div><small>Después</small><strong>{next ? label(next) : "—"}</strong>
        {next?.note && <span>{describe(next.note)}</span>}
      </div>
    </div>
    <div className={css.strip} aria-hidden="true">
      <Neck label={still ? "Tablatura fija" : "Tablatura en movimiento"}>
        <div ref={belt} className={tab.belt+" "+css.track}>
          {visible.map(({start,chord,note},i)=><div key={start} className={tab.beat} data-active={!i} style={{left:i*columnWidth+"%"}}>
            <small>{chord?.symbol ?? (chord===null ? "×" : "…")}</small>
            {note ? <b style={{"--lane":note.string} as CSSProperties}>{note.fret}</b> : <strong>{chord===null ? "×" : "…"}</strong>}
          </div>)}
        </div>
      </Neck>
    </div>
  </>;
}

function PlayAlong({saved,sample,frame,playerRef}:Transport & {saved:Saved}) {
  const {guide} = saved;
  const cues = useMemo(()=>score(guide,sample.video),[guide,sample.video]);
  const reduced = useReducedMotion();
  const [fixed,setFixed] = useState(false);
  const [offset,setOffset] = useState(0);
  const [section,select] = useState(guide.sections[0].id);
  const [a,setA] = useState(time(guide.sections[0].start));
  const [b,setB] = useState(time(guide.sections[0].end));
  const [loop,setLoop] = useState<Loop>();
  const [notice,notify] = useState("");
  const range = {start:ms(a),end:ms(b)};
  const maximum = Math.min(guide.sections.at(-1)!.end,Math.round(sample.duration*1000));
  const error = sample.canSeek ? limits(range,maximum) : "Reproducí el video para habilitar los saltos.";
  const blocked = "Mostrá el reproductor y volvé a intentar el salto.";

  useLayoutEffect(()=>{
    frame.current?.scrollIntoView({block:"start",behavior:"instant"});
  },[frame]);

  function cancel() {
    setLoop(undefined);
    notify("");
  }
  function start(repeat:boolean) {
    if (error) return;
    frame.current?.scrollIntoView({block:"nearest",behavior:"instant"});
    const target = begin(range,repeat,sample,performance.now());
    const position = sample.seconds*1000;
    if (position===range.start) {
      setLoop(repeat ? {...target,phase:"inside"} : undefined);
      notify("");
    } else if (playerRef.current?.seek(range.start/1000)) {
      setLoop(target);
      notify("");
    } else {
      setLoop(undefined);
      notify(blocked);
    }
  }

  useEffect(()=>{
    if (!loop) return;
    function check(current:Loop) {
      const step = follow(current,sample,performance.now());
      if (step.seek && !playerRef.current?.seek(current.start/1000)) {
        setLoop(undefined);
        notify(blocked);
      } else {
        setLoop(step.loop);
        if (step.notice || step.seek) notify(step.notice ?? "");
      }
    }
    if (loop.last===sample) return;
    const timer = setTimeout(()=>check(loop),0);
    return ()=>clearTimeout(timer);
  },[loop,sample,playerRef]);

  useEffect(()=>{
    if (loop?.phase!=="seeking") return;
    const timer = setTimeout(()=>{
      setLoop(undefined);
      notify("YouTube no confirmó el salto. Probá con otro tramo.");
    },Math.max(0,loop.since+5000-performance.now()));
    return ()=>clearTimeout(timer);
  },[loop]);

  return <>
    <Strip cues={cues} sample={sample} offset={offset} still={reduced || fixed} loop={loop} />
    <div className={css.settings}>
      <ViewOptions still={reduced || fixed} disabled={reduced} setFixed={setFixed} />
      <span className={base.caption}>0 al aire · × silencio · … sin guía</span>
    </div>
    {reduced && <p className={base.caption}>Vista fija por movimiento reducido.</p>}
    <div className={css.range}>
      <label className={ui.label}>Sección
        <select aria-label="Sección" className={ui.control+" px-2"} value={section} onChange={e=>{
          cancel();
          const part = guide.sections.find(s=>s.id===e.target.value);
          select(e.target.value);
          if (part) { setA(time(part.start)); setB(time(part.end)); }
        }}>
          <option value="">Personalizado</option>
          {guide.sections.map((s,i)=><option key={s.id} value={s.id}>{i+1} · {s.name}</option>)}
        </select>
      </label>
      <TimeField label="Inicio A" value={a} set={v=>{cancel(); select(""); setA(v);}} />
      <TimeField label="Final B" value={b} set={v=>{cancel(); select(""); setB(v);}} />
    </div>
    <div className={css.settings}>
      <button className={ui.button} disabled={!!error || !!loop} onClick={()=>start(false)}>Ir a A</button>
      <button className={ui.button+" "+ui.primary} disabled={!loop && !!error}
        onClick={()=>loop ? cancel() : start(true)}>{loop ? (loop.repeat ? "Salir del bucle" : "Cancelar salto") : "Repetir A–B"}</button>
    </div>
    <p className={base.caption} role="status">{error || notice || (loop?.phase==="seeking" ? "Buscando el inicio…"
      : loop?.phase==="before" ? "Esperando A…" : loop ? "Repitiendo el tramo" : "")}</p>
    <div className={css.settings}>
      <label className={css.offset}>Desfase visual · {offset>0 ? "+" : ""}{offset} ms
        <input type="range" min={-1000} max={1000} step={25} value={offset}
          onChange={e=>setOffset(Number(e.target.value))} aria-valuetext={offset+" milisegundos"} />
      </label>
      <button className={css.back} onClick={()=>setOffset(0)}>Restablecer desfase</button>
    </div>
  </>;
}
