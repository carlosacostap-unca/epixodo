import { useMemo, useState } from "react";
import { bandError, bandSteps, freeBand, grooves, keys, styles, type Band, type Style } from "./band";
import type { Instruments } from "./instruments";
import type { Mix } from "./sounds";
import type { Segment, TransportEvent } from "./sequence";
import ui from "../../components/workspace-screen.module.css";
import base from "./bass.module.css";
import css from "./band.module.css";

const labels = { drums:"Batería", guitar:"Guitarra", keys:"Teclado", bass:"Bajo guía", click:"Clic" };
const bandChannels = Object.keys(labels) as (keyof Mix)[];
const basicChannels: (keyof Mix)[] = ["bass","click","drums"];

export function Channels({audio, band, reference, setReference, attempt}: {
  audio: Instruments; band?: Band; reference?: boolean; setReference?: (value:boolean)=>void; attempt?: boolean;
}) {
  return <div className={base.channels}>
    {(band ? bandChannels : basicChannels).map(key=>{
      const label = key === "bass" && !band ? "Bajo" : labels[key];
      const locked = !!band && key === "bass" && !!attempt;
      const level = locked || (key === "bass" && reference === false) ? 0 : audio.mix[key];
      function change(value:number) {
        if (key === "bass" && setReference) {
          setReference(value > 0);
          audio.player.reference(value > 0);
          if (!value) return;
        }
        audio.level(key,value);
      }
      return <div key={key}>
        <button aria-label={"Silenciar " + label} aria-pressed={!level} disabled={locked}
          onClick={()=>change(level ? 0 : audio.last[key])}>{label}{!level && " · Silencio"}</button>
        <input type="range" aria-label={"Volumen de " + label} disabled={locked} value={level}
          onChange={e=>change(e.target.valueAsNumber)} />
        <span>{level}%</span>
      </div>;
    })}
  </div>;
}

export function BandMute({audio}:{audio:Instruments}) {
  return <button className={css.mute} onClick={()=>audio.silenceBand(!audio.muted)} aria-pressed={audio.muted}>
    {audio.muted ? "Activar banda" : "Silenciar banda"}
  </button>;
}

type ChartProps = { band:Band; range:Segment; event?:TransportEvent };

export function Chords({band,range,event}:ChartProps) {
  const counting = event?.bar === -1;
  const index = event && event.bar >= 0 ? event.bar : range.first;
  const next = counting ? index : index < range.last ? index+1 : range.repeat ? range.first : undefined;
  const bar = band.bars[index];
  if (!bar) return null;
  return <div className={css.chords} aria-label="Acordes del acompañamiento">
    <div><small>{counting ? "Cuenta previa" : "Ahora · " + (index+1) + "/" + band.bars.length}</small>
      <strong>{counting ? (event.beat+1) : bar.chord}</strong></div>
    <div><small>Sigue</small><b>{next === undefined ? "Fin" : band.bars[next].chord}</b></div>
    <div className={css.beats} aria-label="Pulsos de la banda">
      {[0,1,2,3].map(n=><span key={n} data-active={event && Math.floor(event.beat)===n}>{n+1}</span>)}
    </div>
  </div>;
}

function Chart({band,range,event}:ChartProps) {
  const index = event && event.bar >= 0 ? event.bar : range.first;
  const current = band.bars[index];
  return <>
    <Chords band={band} range={range} event={event} />
    <ol className={css.chart} aria-label="Progresión de acordes">
      {band.bars.map((bar,i)=><li key={i} aria-current={index===i ? "step" : undefined}
        data-outside={i<range.first || i>range.last}>
        <small>{i+1}</small><b>{bar.chord}</b>
      </li>)}
    </ol>
    <div className={css.score} aria-label="Ataques en el compás">
      {(["kick","snare","hat","guitar","keys","bass"] as const).map((part,row)=>
        <div key={part}><span>{["Bombo","Caja","Hi-hat","Guitarra","Teclado","Bajo"][row]}</span>
          {Array.from({length:16},(_,cell)=>{
            const hit = current.hits.find(h=>h.part===part && h.at===cell);
            return <i key={cell} aria-hidden="true" data-hit={hit ? hit.accent ? "strong" : "soft" : undefined}
              data-playing={event && event.bar>=0 && Math.floor(cell/4)===Math.floor(event.beat)} />;
          })}
        </div>)}
    </div>
    <p className={base.caption}>Cada grupo marca un pulso. Los cuadros de color indican los ataques de cada parte.</p>
  </>;
}

// Commit complete numbers only, so typing 120 never briefly sets the tempo to 1 or 12.
function NumberField({label,value,commit,min,max}:{
  label:string; value:number; commit:(n:number)=>void; min:number; max:number;
}) {
  const [draft,setDraft] = useState<string>();
  return <label>{label}<input className={ui.control} type="number" inputMode="numeric" min={min} max={max}
    value={draft ?? value} onChange={e=>setDraft(e.target.value)}
    onBlur={e=>{ if (draft !== undefined) commit(e.target.valueAsNumber); setDraft(undefined); }}
    onKeyDown={e=>{
      if (e.key === "Enter") e.currentTarget.blur();
      if (e.key === "Escape") setDraft(undefined);
    }} /></label>;
}

const entire = (band:Band) => ({first:0,last:band.bars.length-1,countIn:true,repeat:true});

export function BandRoom({audio}:{audio:Instruments}) {
  const {player,playback} = audio;
  const [style,setStyle] = useState<Style>("rock");
  const [key,setKey] = useState(grooves.rock.key);
  const band = useMemo(()=>freeBand(style,key),[style,key]);
  const [range,setRange] = useState(()=>entire(band));
  const [tempo,setTempo] = useState(60);
  const [reference,setReference] = useState(false);
  const [error,setError] = useState("");
  const active = playback.state === "playing";
  const paused = playback.state === "paused";
  const event = playback.event;
  function change(next:Style,tonic:number) {
    audio.stopMusic();
    setStyle(next);
    setKey(tonic);
    setRange(next === style ? {...range,countIn:true} : entire(freeBand(next,tonic)));
    setError("");
  }
  function update(segment:Segment,bpm:number) {
    const issue = bandError(band,segment,bpm);
    setError(issue ?? "");
    if (issue) return;
    if (segment.first!==range.first || segment.last!==range.last) player.stop();
    if (tempo!==bpm) player.tempo(bpm);
    setTempo(bpm);
    setRange(segment);
  }
  function play() {
    if (active) return player.pause();
    if (paused) return player.resume();
    audio.stopMusic();
    void player.play({steps:bandSteps(band,range,tempo), bpm:tempo, band, reference,
      repeat:range.repeat, countIn:range.countIn});
  }
  return <section className={ui.panel+" "+css.room} aria-label="Ensayo libre con banda">
    <div className={css.main}>
      <div className={css.heading}>
        <div><h2 className={ui.panelTitle}>Banda libre</h2>
          <p className={base.caption}>Ensayá sin puntaje. Tu lección y su tiempo se mantienen aparte.</p></div>
        <label>Tonalidad
          <select className={ui.control} aria-label="Tonalidad" value={key} onChange={e=>change(style,Number(e.target.value))}>
            {keys.map((note,n)=><option key={note} value={n}>{note}</option>)}
          </select>
        </label>
      </div>
      <div role="group" aria-label="Estilo de la banda" className={css.styles}>
        {styles.map(s=><button key={s} aria-pressed={style===s}
          onClick={()=>{ if (style!==s) change(s,grooves[s].key); }}>{grooves[s].title}</button>)}
      </div>
      <div className={css.transport}>
        <button className={base.listen} disabled={playback.state==="loading"} onClick={play}>
          <span aria-hidden="true">{active ? "Ⅱ" : "▶"}</span>{active ? "Pausar banda" : paused ? "Retomar banda" : "Tocar con banda"}
        </button>
        <button className={ui.button} disabled={playback.state==="idle"} onClick={player.stop} aria-label="Detener banda">■</button>
        <label><input type="checkbox" checked={range.repeat} onChange={e=>{
          player.loop(e.target.checked);
          setRange({...range,repeat:e.target.checked});
        }} /> Repetir</label>
        <label><input type="checkbox" checked={range.countIn} onChange={e=>setRange({...range,countIn:e.target.checked})} /> Cuenta previa</label>
      </div>
      {audio.message && <p role="status" className={base.caption}>{audio.message}</p>}
      <Chart band={band} range={range} event={event} />
    </div>
    <div className={css.side}>
      <div className={css.settings}>
        <NumberField label="BPM" value={tempo} min={40} max={200} commit={bpm=>update(range,bpm)} />
        <NumberField label="Desde" value={range.first+1} min={1} max={band.bars.length}
          commit={n=>update({...range,first:n-1},tempo)} />
        <NumberField label="Hasta" value={range.last+1} min={1} max={band.bars.length}
          commit={n=>update({...range,last:n-1},tempo)} />
      </div>
      <input className={css.tempo} aria-label="Tempo de la banda" type="range" min={40} max={200}
        value={tempo} onChange={e=>update(range,e.target.valueAsNumber)} />
      {error && <p className={css.error} role="alert">{error}</p>}
      <div className={css.heading}><h3 className={ui.panelTitle}>Mezcla</h3><BandMute audio={audio} /></div>
      <Channels band={band} audio={audio} reference={reference} setReference={setReference} />
      <p className={base.caption}>Activá el bajo guía para escuchar una línea posible. Usá auriculares si conectás el micrófono.</p>
      <p className={css.hint}>{grooves[style].hint}</p>
    </div>
  </section>;
}
