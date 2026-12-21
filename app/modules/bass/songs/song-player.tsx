import { memo, useMemo, useState } from "react";
import { Channels } from "../band-room";
import type { Instruments } from "../instruments";
import { sequence, type Segment } from "../sequence";
import { describe, Tablature } from "../tablature";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./songs.module.css";
import { arrangeSong, transition, type Appearance, type Score, type Song } from "./score";

const Phrase = memo(function Phrase({score,part}:{score:Score;part:Appearance}) {
  const bars = score.bars.slice(part.first,part.last+1);
  return <svg viewBox="0 0 120 24" preserveAspectRatio="none" aria-hidden="true">
    {[1,2,3,4].map(string=><path key={string} d={"M0 "+(string*6-3)+"h120"} stroke="currentColor" opacity=".2" />)}
    {bars.map((bar,i)=>bar.map((note,j)=>note &&
      <rect key={i+"-"+j} x={120*(i+j/bar.length)/bars.length} y={note.string*6-5}
        width={96/(bars.length*bar.length)} height="4" rx=".7" fill="currentColor" />))}
  </svg>;
});

function bounds({first,last}:Pick<Appearance,"first"|"last">) {
  return first===last ? String(first+1) : (first+1)+"–"+(last+1);
}

export default function SongPlayer({song,audio}:{song:Song;audio:Instruments}) {
  const score = useMemo(()=>arrangeSong(song),[song]);
  const {appearances,bars} = score;
  const barOptions = useMemo(()=>bars.map((_,index)=><option key={index} value={index}>{index+1}</option>),[bars]);
  const [range,select] = useState<Segment>({first:0,last:bars.length-1,countIn:true,repeat:false});
  const [speed,setSpeed] = useState(1);
  const [guide,setGuide] = useState(false);
  const {player,playback,stopMusic} = audio;
  const {state,event} = playback;
  const busy = state==="loading";
  const current = event && event.bar>=0 ? event.bar : range.first;
  const playing = appearances.find(part=>part.first<=current && part.last>=current);
  const selected = appearances.find(p=>p.first===range.first && p.last===range.last);
  const whole = range.first===0 && range.last===bars.length-1;
  const join = appearances.find(p=>p.last===range.first && range.last===p.last+1);
  const effective = song.bpm*speed;

  function choose({first,last}:Pick<Segment,"first"|"last">) {
    stopMusic();
    select({...range,first,last});
  }
  function start(guideOnly:boolean) {
    stopMusic();
    setGuide(guideOnly);
    void player.play({steps:sequence(score,range),bpm:effective,repeat:range.repeat,
      countIn:range.countIn,reference:!guideOnly});
  }
  const controls = <>
    {state==="idle" || busy ? <>
      <button className={base.listen} disabled={busy} onClick={()=>start(false)}>
        <span aria-hidden="true">▶</span>{busy ? "Preparando…" : "Escuchar ejemplo"}
      </button>
      <button className={base.perform} disabled={busy} onClick={()=>start(true)}>Tocar con guía</button>
    </> : <button className={base.listen} onClick={()=>{
      if (state==="paused") player.resume();
      else { audio.input.mute(); player.pause(); }
    }}>{state==="paused" ? "Retomar" : "Pausar"}</button>}
    <button className={ui.button} disabled={state==="idle"} onClick={player.stop}>Detener</button>
  </>;

  return <>
    <div className={css.form}>
      <div className={css.row}>
        <h3 className={ui.panelTitle}>Secciones</h3>
        <button className={css.link} aria-pressed={whole} onClick={()=>choose({first:0,last:bars.length-1})}>
          Obra completa · {bars.length} {bars.length===1 ? "compás" : "compases"}
        </button>
      </div>
      <div className={css.parts} role="group" aria-label="Orden de interpretación">
        {appearances.map(part=><button key={part.index} aria-pressed={selected===part}
          aria-current={event && playing===part ? "step" : undefined} onClick={()=>choose(part)}>
          <span>{part.name}</span><small>{bounds(part)}</small>
          <Phrase score={score} part={part} />
        </button>)}
      </div>
      <div className={css.range}>
        {appearances.length>1 && <label>Unir secciones
          <select className={ui.control} aria-label="Unir secciones" value={join?.index ?? ""}
            onChange={e=>{
              const fragment = transition(score,Number(e.target.value));
              stopMusic();
              select({...range,...fragment,repeat:true});
            }}>
            <option value="" disabled>Último y primer compás</option>
            {appearances.slice(0,-1).map((p,i)=><option key={i} value={i}>
              {p.name} → {appearances[i+1].name} · {p.last+1}–{p.last+2}
            </option>)}
          </select>
        </label>}
        {(["first","last"] as const).map(edge=><label key={edge}>{edge==="first" ? "Desde" : "Hasta"}
          <select className={ui.control} aria-label={edge==="first" ? "Desde el compás" : "Hasta el compás"}
            value={range[edge]} onChange={e=>{
              const n = Number(e.target.value);
              choose(edge==="first" ? {first:n,last:Math.max(range.last,n)} : {first:Math.min(range.first,n),last:n});
            }}>
            {barOptions}
          </select>
        </label>)}
      </div>
      <div className={base.row}>
        <div className={base.speeds} role="group" aria-label="Velocidad de ensayo">
          {[.5,.75,1].map(rate=><button key={rate} aria-pressed={speed===rate}
            onClick={()=>{setSpeed(rate);player.tempo(song.bpm*rate);}}>{rate*100}%</button>)}
        </div>
        <label><input type="checkbox" checked={range.countIn}
          onChange={e=>select({...range,countIn:e.target.checked})} /> Cuenta previa</label>
        <label><input type="checkbox" checked={range.repeat}
          onChange={e=>{player.loop(e.target.checked);select({...range,repeat:e.target.checked});}} /> Repetir</label>
      </div>
      <div className={base.row}>{controls}</div>
      <p className={base.caption}>La guía deja el bajo en tus manos y mantiene el clic, la batería y la tablatura.</p>
      {audio.message && <p role="status">{audio.message}</p>}
    </div>
    <Tablature capture={audio.capture} lesson={score} player={player} input={audio.input} playback={playback} range={range} bpm={effective}
      controls={controls} scored={false} drill={false} message="" cue={
        <div className={base.cue}>
          <strong>{event?.bar===-1 ? "Cuenta previa · "+(event.beat+1)+" / 4" :
            event ? playing?.name+" · Compás "+(current+1) :
            (whole ? "Obra completa" : selected?.name ?? (join ? "Transición" : "Fragmento"))+" · "+bounds(range)}</strong>
          <span>{event && event.bar>=0 ?
            (guide ? "Guía" : "Ejemplo")+" · "+(event.note ? describe(event.note) : "Apagá las cuerdas") :
            Math.round((range.last-range.first+1)*240/effective*10)/10+" s por vuelta"}</span>
        </div>
      } />
    <details className={base.mixer+" "+css.mix}>
      <summary>Mezcla del ensayo</summary>
      <Channels audio={audio} attempt={guide && state!=="idle"} />
    </details>
  </>;
}
