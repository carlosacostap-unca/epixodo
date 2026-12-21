import { useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import type { createPlayer, Playback } from "./audio";
import type { BassInput } from "./input";
import type { Lesson, Note } from "./course";
import type { Correction } from "./evaluation";
import { beatLabel, type Segment } from "./sequence";
import { pitch } from "./practice";
import { feedback } from "./report";
import styles from "./bass.module.css";
import tab from "./tablature.module.css";
import ui from "../../components/workspace-screen.module.css";
import type { Capture } from "./recording/capture";
import { Indicator } from "./recording/indicator";

const strings = [1,2,3,4];
function fretMark(note: Note) {
  if (note.hold) return "—";
  if (note.articulation === "slap") return "T" + note.fret;
  return String(note.fret) + (note.articulation ? note.articulation + note.target : "");
}

export function describe({string, fret, hold, accent, articulation, target}: Note) {
  const action = { s:"deslizá", h:"ligá hacia arriba", p:"ligá hacia abajo", slap:"golpeá con pulgar" };
  const gesture = articulation ? " · " + action[articulation] + (target === undefined ? "" : " al " + target) : "";
  return (hold ? "Sostené · " : accent ? "Acentuá · " : "") + "Cuerda " + string + ", " +
    (fret ? "traste " + fret : "al aire") + ", " + pitch(string, fret).label + gesture;
}

type ScoreProps = {
  lesson: Pick<Lesson,"bars">; range: Segment; playback: Playback; player: ReturnType<typeof createPlayer>;
  corrections?: Correction[];
};

function symbol(c: Correction) {
  return c.result === "correct" ? "✓" : c.result === "unknown" ? "?" : "!";
}

function Fixed({ lesson, playback, corrections, range }: ScoreProps) {
  const { event, standalone } = playback;
  const [startBar,setStart] = useState(range.first);
  const active = !standalone && event ? Math.max(range.first,event.bar) : undefined;
  // Bound the number of visible cells for long imported scores.
  const pageSize = 8;
  const first = active ?? startBar;
  const last = active ?? Math.min(startBar+pageSize-1,range.last);
  return <div className={tab.fixed}>
    {active===undefined && range.last-range.first>=pageSize && <div className={tab.tools}>
      <button className={ui.button} disabled={first===range.first} onClick={()=>setStart(first-pageSize)}>Anteriores</button>
      <span aria-live="polite">Compases {first+1}–{last+1} de {range.last+1}</span>
      <button className={ui.button} disabled={last===range.last} onClick={()=>setStart(last+1)}>Siguientes</button>
    </div>}
    {lesson.bars.map((bar, index) => {
      if (index<first || index>last) return null;
      // Keep the two halves of dense bars legible even on narrow phones.
      return (bar.length === 16 ? [0,8] : [0]).map(start =>
        <div key={index+"-"+start} className={styles.bar} aria-label={"Compás " + (index + 1)}>
        <div aria-hidden="true" className={styles.column}><small>#{index + 1}</small>
          {strings.map(s => <span key={s} aria-hidden="true">{pitch(s, 0).name}</span>)}
        </div>
        {bar.slice(start,start+8).map((note,offset) => {
          const i = start + offset;
          const beat = i * 4 / bar.length;
          const correction = corrections?.find(c=>c.bar===index && c.column===i);
          return <div key={i} className={styles.column} data-result={correction?.result}
            data-active={event && event.bar >= 0 && (standalone ? event.beat === Math.floor(beat) : event.bar === index && event.column === i)}>
            <span className="sr-only">{beatLabel(beat) + ", " + (note ? describe(note) : "silencio")}</span>
            <small aria-hidden="true">{note?.accent && ">"}{beatLabel(beat)}</small>
            {strings.map(s => <span aria-hidden="true" key={s}>{note?.string === s && <b data-gesture={!!note.articulation}>{fretMark(note)}</b>}</span>)}
            {!note && <strong aria-hidden="true">×</strong>}
            {correction && <em title={feedback(correction)} className={styles.verdict}>
              <span aria-hidden="true">{symbol(correction)}</span>
              <span className="sr-only">{feedback(correction)}</span>
            </em>}
          </div>;
        })}
      </div>);
    })}
  </div>;
}

export function Neck({children,dense=false,label}: {children:ReactNode;dense?:boolean;label:string}) {
  return <div className={tab.neck} data-dense={dense} aria-label={label}>
    <div className={tab.tuning}>{strings.map(s=><span key={s}>{pitch(s,0).name}</span>)}</div>
    <div className={tab.window}>
      <div className={tab.strings} aria-hidden="true">{strings.map(s=><i key={s} />)}</div>
      <div className={tab.line} aria-hidden="true" />
      {children}
    </div>
  </div>;
}

function Moving({lesson, playback, player, range, corrections}: ScoreProps) {
  const belt = useRef<HTMLDivElement>(null);
  const event = playback.event;
  const origin = Math.floor((event?.offset ?? 0) / 4) * 4;
  const playing = playback.state === "playing";
  const bars = range.last - range.first + 1;
  useLayoutEffect(() => {
    const strip = belt.current!;
    let frame: number;
    function paint() {
      const beat = player.position()?.beat ?? 0;
      strip.style.transform = "translate3d(calc(" + (origin - beat) + " * var(--step)),0,0)";
      if (playing) frame = requestAnimationFrame(paint);
    }
    paint();
    return () => cancelAnimationFrame(frame);
  }, [player, origin, playing, playback.state]);

  // One bar behind the line, the current bar and the next two cover the
  // visible window even at the widest zoom. Negative beats are the count-in.
  const columns: ReactNode[] = [];
  for (let offset = origin-4; offset <= origin+8; offset+=4) {
    if (offset < 0 && (offset !== -4 || !event || event.bar >= 0)) continue;
    if (!range.repeat && offset >= bars*4*(event?.turn ?? 1)) continue;
    const bar = offset < 0 ? -1 : range.first + (offset/4) % bars;
    const notes = bar < 0 ? [null,null,null,null] : lesson.bars[bar];
    notes.forEach((note,column) => {
      const beat = column * 4 / notes.length;
      const at = offset + beat;
      const correction = corrections?.find(c=>c.bar===bar && c.column===column);
      const label = bar === -1 ? "Cuenta previa" : "Compás " + (bar+1) + ", " + (note ? describe(note) : "silencio");
      columns.push(<div key={at} className={tab.beat} style={{left:"calc(" + (at-origin) + " * var(--step))"}}
        data-active={event?.offset === at} data-result={correction?.result} data-first={!column} data-beat={at}>
        <small>{note?.accent && ">"}{beatLabel(beat)}</small>
        <span className="sr-only">{label}{correction && ". " + feedback(correction)}</span>
        {note ? <b data-gesture={!!note.articulation} style={{"--lane":note.string} as CSSProperties}>{fretMark(note)}</b> :
          <strong>{bar === -1 ? column+1 : "×"}</strong>}
        {correction && <em title={feedback(correction)}>{symbol(correction)}</em>}
      </div>);
    });
  }
  return <Neck dense={lesson.bars.some(bar=>bar.length===16)} label="Tablatura en movimiento">
    <div ref={belt} className={tab.belt}>{columns}</div>
  </Neck>;
}

const preference = "(prefers-reduced-motion: reduce)";
function subscribeMotion(fn: () => void) {
  const media = window.matchMedia(preference);
  media.addEventListener("change",fn);
  return () => media.removeEventListener("change",fn);
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia(preference).matches, () => true);
}

export function ViewOptions({still,disabled,setFixed}: {still:boolean;disabled:boolean;setFixed:(value:boolean)=>void}) {
  return <div className={tab.options} role="group" aria-label="Vista de tablatura">
    <button aria-pressed={still} onClick={()=>setFixed(true)}>Vista fija</button>
    <button aria-pressed={!still} disabled={disabled} onClick={()=>setFixed(false)}>En movimiento</button>
  </div>;
}

function Live({ corrections = [] }: { corrections?: Correction[] }) {
  const last = corrections.at(-1);
  let streak = 0;
  for (let i=corrections.length-1; i>=0 && corrections[i].result==="correct"; i--) streak++;
  return <div className={tab.live} data-result={last?.result}>
    <b>Racha · {streak}</b>
    <div aria-label="Últimas posiciones" className={tab.trail}>
      {corrections.slice(-8).map(c=><i key={c.bar+"-"+c.column} data-result={c.result}
        title={"Compás " + (c.bar+1) + " · " + feedback(c)}>{symbol(c)}</i>)}
    </div>
    <span>{last ? feedback(last) : "Esperando la primera posición…"}</span>
  </div>;
}

type Props = ScoreProps & {
  capture: Capture;
  input: BassInput; bpm: number; controls: ReactNode; cue: ReactNode; scored: boolean;
  message: string; drill: boolean; resume?: () => void;
};

export function Tablature(props: Props) {
  const { playback, controls, input, cue, scored, corrections, message, bpm, drill, resume } = props;
  const [fixed, setFixed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [full, setFull] = useState(false);
  const [fallback, setFallback] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const expand = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const monitoring = useSyncExternalStore(input.subscribe, () => input.snapshot().monitoring, () => false);
  const still = reduced || fixed || playback.standalone;
  const running = playback.state === "playing" && !playback.standalone;
  useLayoutEffect(() => {
    if (!running || expanded) return;
    const stage = panel.current!;
    const rect = stage.getBoundingClientRect();
    if (rect.bottom > window.innerHeight || rect.top < 70) {
      stage.scrollIntoView({block:"center", behavior:"instant"});
    }
  }, [running,expanded]);
  useLayoutEffect(() => {
    if (!expanded) return;
    const modal = dialog.current!;
    modal.showModal();
    const change = () => setFull(document.fullscreenElement === panel.current);
    document.addEventListener("fullscreenchange",change);
    return () => {
      document.removeEventListener("fullscreenchange",change);
      modal.close();
    };
  },[expanded]);
  const restore = useRef(false);
  useLayoutEffect(() => {
    if (!expanded && restore.current) {
      restore.current = false;
      expand.current?.focus({preventScroll:true});
    }
  },[expanded]);
  function close() {
    restore.current = true;
    setExpanded(false);
    setFallback(false);
    setFull(false);
  }
  async function fullscreen() {
    try {
      if (full) await document.exitFullscreen();
      else await panel.current!.requestFullscreen();
    } catch { setFallback(true); }
  }
  const view = <div ref={panel} className={tab.stage} data-large={expanded} data-connected={monitoring}>
    <div className={tab.tools}>
      <div className={tab.heading}>
        <h3>Patrón de práctica</h3>
        <span>4/4 · {bpm.toLocaleString("es-AR")} BPM</span>
        {playback.event && playback.event.turn > 1 && <span>Vuelta {playback.event.turn}</span>}
      </div>
      <ViewOptions still={still} disabled={reduced || playback.standalone} setFixed={setFixed} />
      {expanded ? <>
        <button className={ui.button} onClick={fullscreen}>{full ? "Salir de pantalla completa" : "Pantalla completa"}</button>
        <button className={ui.button} onClick={close}>Cerrar vista</button>
      </> : <button className={ui.button} ref={expand} onClick={()=>setExpanded(true)}>
        <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.5" fill="none" aria-hidden="true">
          <path d="M1 6V1h5M10 1h5v5M15 10v5h-5M6 15H1v-5"/>
        </svg>Ampliar</button>}
    </div>
    {fallback && <p role="status">No se pudo usar pantalla completa. Seguís en la vista ampliada.</p>}
    {reduced && <p className={styles.caption}>Vista fija por tu preferencia de movimiento reducido.</p>}
    {expanded && <div className={tab.transport}><Indicator capture={props.capture} inline />{controls}
      {monitoring && <button className={ui.button} onClick={()=>input.mute()}>Silenciar</button>}
    </div>}
    {cue}
    {still ? <Fixed key={props.range.first+"-"+props.range.last} {...props} /> : <Moving {...props} />}
    {scored && <Live corrections={corrections} />}
    {message && <p className={styles.caption} role="status">{message}</p>}
    {resume && <button className={ui.button} onClick={resume}>Retomar tramo original</button>}
    {expanded && !scored && corrections && <p className={tab.summary}>
      Última vuelta · {corrections.filter(c=>c.result==="correct").length} de {corrections.length} aciertos. Cerrá la vista para revisar el informe.
    </p>}
    <p className={tab.legend}>{still ? "Leé de izquierda a derecha." : "Tocá al cruzar la línea."}
      {" "}<b>0</b> al aire · <b>1–12</b> traste · <b>×</b> silencio
      {props.lesson.bars.some(bar=>bar.some(n=>n?.hold)) && " · — sostené sin volver a pulsar"}
      {props.lesson.bars.some(bar=>bar.some(n=>n?.accent)) && " · > acento"}
      {props.lesson.bars.some(bar=>bar.some(n=>n?.articulation)) && " · s deslizá · h ligado ascendente · p descendente · T pulgar"}
      {(scored || corrections) && " · ✓ acierto · ! corregir · ? sin evaluar"}
      {drill && " · El informe original se conserva."}</p>
  </div>;
  return expanded ? <dialog className={tab.modal} aria-label="Ensayo ampliado" ref={dialog}
    onCancel={e=>{e.preventDefault(); close();}}>{view}</dialog> : view;
}
