import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Saved } from "../guides/storage";
import type { Practice } from "../discovery/catalog";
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

export function GuidePicker({video,practice,...transport}:Transport & {
  video:string; practice?:Practice;
}) {
  const verified = transport.sample.video===video;
  const saved = verified && practice?.saved.guide.videoId===video ? practice.saved : undefined;
  return <div className={css.picker} data-guided={!!saved}>
    {!verified && <p role="status" className={base.caption}>El reproductor no confirma este video. Volvé a cargar el enlace para seguir la guía.</p>}
    {verified && <div className={css.choose}>
      {saved && <div>Guía de Epixodo · {saved.guide.title}<p className={base.caption}>{practice?.source}</p></div>}
      <a href="#bass-discovery" className={css.back}>{saved ? "Cambiar guía" : "Buscar guías"}</a>
    </div>}
    {saved && <PlayAlong key={saved.id} saved={saved} {...transport} />}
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
