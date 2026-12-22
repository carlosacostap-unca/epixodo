import { memo, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Instruments } from "../instruments";
import type { Piece } from "./model";
import { instrument, performancePlan, timbreNames, type PerformancePlan } from "./performance";
import { scoreTransport, type ScoreTransport } from "./transport";
import type { ScoreMix } from "./synth";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./player.module.css";

const button = ui.button + " " + css.toggle;
const control = ui.control + " px-2";
function clock(ms: number) {
  return Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2,"0");
}
type Props = { piece: Piece; audio: Instruments; disabled: boolean };
type Controls = { plan: PerformancePlan; player: ScoreTransport };

// One overview bin per column, based on actual attacks, not an audio waveform.
const Activity = memo(function Activity({plan, track, start, end}: {
  plan: PerformancePlan; track: number | null; start: number; end: number;
}) {
  const bins = Array.from({length:96},()=>({hits:0,bass:false}));
  for (const hit of plan.hits) {
    if (hit.start < start || hit.start >= end) continue;
    const bin = bins[Math.floor((hit.start-start)*bins.length/(end-start))];
    bin.hits++;
    if (track === hit.track) bin.bass = true;
  }
  const peak = Math.max(1,...bins.map(b=>b.hits));
  return <div className={css.activity} aria-hidden="true">
    {bins.map((b,i)=><i key={i} data-bass={b.bass} style={{height: Math.max(5,100*Math.sqrt(b.hits/peak))+"%"}} />)}
  </div>;
});

function Volume({name, value, set, disabled}: {
  name:string; value:number; set:(n:number)=>void; disabled?:boolean;
}) {
  return <label className={css.fader}>
    <input aria-label={name} type="range" min={0} max={100} value={value} disabled={disabled}
      aria-valuetext={value+" %"} onChange={e=>set(e.currentTarget.valueAsNumber)} />
    <span>{value}%</span>
  </label>;
}

const Mixer = memo(function Mixer({plan,player,mix}: Controls & {mix: ScoreMix}) {
  const locked = mix.without !== null;
  return <details className={css.details}>
    <summary>Mezcla de pistas · {plan.tracks.length}</summary>
    <div className={css.channels}>
      <div className={css.channel}>
        <strong>Partitura completa</strong>
        <Volume name="Volumen de la partitura" value={mix.master} set={master=>player.setMix({...mix,master})} />
      </div>
      <div className={css.channel}>
        <strong>Clic y cuenta previa</strong>
        <Volume name="Volumen del clic" value={mix.click} set={click=>player.setMix({...mix,click})} />
      </div>
      {locked && <p className={base.caption}>Restaurá la mezcla para volver a ajustar las pistas.</p>}
      {plan.tracks.map(p=>{
        const id = p.track;
        const channel = mix.channels[id];
        const title = (id+1)+" · "+p.name;
        const solo = !locked && mix.solo === id;
        const muted = mix.without === id || channel.muted;
        const update = (patch: Partial<typeof channel>) => player.setMix({...mix,
          channels:{...mix.channels,[id]:{...channel,...patch}}});
        return <div className={css.channel} key={id}>
          <div><strong>{title}</strong><p>{timbreNames[instrument(p)]}</p></div>
          <Volume name={"Volumen de "+title} value={channel.volume} set={volume=>update({volume})} disabled={locked}/>
          <div className={css.row}>
            <button className={button} aria-pressed={muted && !solo} disabled={locked || solo}
              aria-label={"Silenciar "+title} onClick={()=>update({muted:!channel.muted})}>Silenciar</button>
            <button className={button} aria-pressed={solo} disabled={locked}
              aria-label={"Solo "+title} onClick={()=>player.setMix({...mix,solo:solo ? null : id})}>Solo</button>
          </div>
        </div>;
      })}
    </div>
  </details>;
});

function Deck({ plan, player, audio, disabled, piece }: Controls & Props) {
  const state = useSyncExternalStore(player.subscribe, player.snapshot, player.snapshot);
  const calibration = useSyncExternalStore(audio.input.subscribe, () => {
    const {status} = audio.input.snapshot();
    return status === "noise" || status === "notes";
  }, () => false);
  const [invalid,setInvalid] = useState("");
  const [first,setFirst] = useState("1");
  const [last,setLast] = useState(String(plan.starts.length));
  const range = player.range();
  const mix = player.mix();
  const running = state.state === "playing" || state.state === "counting";
  const loading = state.state === "loading";
  const active = running || loading;
  const visit = piece.visits[state.visit];
  const start = plan.starts[range.first], end = plan.starts[range.last+1] ?? plan.duration;
  const fraction = (state.ms-start)/(end-start);
  const at = "Compás " + (visit.bar + 1) + " · aparición " + (state.visit + 1);
  const status = { loading:"Preparando sonido…", idle:"Listo", playing:"En reproducción", counting:"Cuenta previa",
    paused:"En pausa", ended:"Fin del tramo" }[state.state];
  const substitute = useMemo(()=> plan.tracks.filter(p => instrument(p)==="keys").map(p=>p.name),[plan]);

  useEffect(()=>player.connect(),[player]);
  useEffect(()=>player.select(piece.selected),[player,piece.selected]);

  function change(from: string, to: string) {
    setFirst(from);
    setLast(to);
    try {
      player.setRange({...range,first:Number(from)-1,last:Number(to)-1});
      setInvalid("");
    } catch(e) {
      player.stop();
      setInvalid(e instanceof Error ? e.message : "Revisá los límites.");
    }
  }
  function toggleLoop() {
    if (range.repeat && active) setLast(String(plan.starts.length));
    player.repeat(!range.repeat);
  }
  function togglePlayback() {
    if (active) player.pause();
    else {
      audio.stopMusic();
      void player.play();
    }
  }
  return <section aria-label="Reproductor de Guitar Pro" className={css.deck}>
    <div className={css.readout}>
      <div>
        <strong>{state.state === "counting" ? "Cuenta previa · "+state.count : at}</strong>
        {visit.section && <span> · {visit.section}</span>}
      </div>
      <span>{clock(state.ms)} / {clock(plan.duration)} · Vuelta {state.lap}</span>
    </div>
    <div className={css.scrub}>
      <Activity plan={plan} start={start} end={end} track={state.track}/>
      <span className={css.playhead} style={{left:fraction*100+"%"}} />
      <input type="range" min={start} max={end-1} step={1} value={Math.min(end-1,Math.round(state.ms))}
        aria-label="Posición en la partitura" aria-valuetext={at+" · "+clock(state.ms)}
        onChange={e=>player.seek(e.currentTarget.valueAsNumber)}
        onKeyDown={e=>{
          const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (delta) { e.preventDefault(); player.seek(Math.max(start,Math.min(end-1,state.ms+delta*1000))); }
        }}/>
    </div>
    <div className={css.row}>
      <div className={css.transport}>
        <button className={ui.button} aria-label="Compás anterior" disabled={state.visit<=range.first}
          onClick={()=>player.seek(plan.starts[state.visit-1])}>│◀</button>
        <button className={ui.button+" "+ui.primary} disabled={!active && (disabled || calibration || !!invalid)}
          onClick={togglePlayback}>
          <span aria-hidden="true">{active ? "Ⅱ" : "▶"}</span>
          {loading ? "Cancelar" : running ? "Pausar" : state.state==="paused" ? "Retomar" : "Reproducir"}
        </button>
        <button className={ui.button} aria-label="Compás siguiente" disabled={state.visit>=range.last}
          onClick={()=>player.seek(plan.starts[state.visit+1])}>▶│</button>
      </div>
      <button className={ui.button} disabled={state.state==="idle"} onClick={player.stop}>Detener</button>
      <label className={css.speed}>Velocidad
        <select aria-label="Velocidad" className={control} value={state.speed} onChange={e=>player.speed(Number(e.target.value))}>
          {Array.from({length:21},(_,i)=>(10+i)/20).map(n=>
            <option key={n} value={n}>{n.toLocaleString("es-AR")}×</option>)}
        </select>
      </label>
      <button className={button} disabled={state.track===null} aria-pressed={mix.without!==null}
        onClick={player.toggleBass}>{mix.without!==null ? "Restaurar mezcla" : "Tocar sin el bajo"}</button>
    </div>
    <div className={css.info}>
      <span role="status">{status}</span>
      <span>{state.track===null ? "Confirmá una pista para tocar sin el bajo." :
        mix.without!==null ? "Sin "+piece.parts[state.part!].name : "En verde, entradas de "+piece.parts[state.part!].name}</span>
    </div>
    {calibration && <p>Terminá de calibrar la entrada antes de reproducir.</p>}
    {state.message && <p role="alert" className={css.warning}>{state.message}</p>}
    {state.fallback && <p role="status" className={css.warning}>Faltan muestras de bajo. Se usa síntesis de respaldo.</p>}
    {!!substitute.length && <p className={base.caption}>Se usa un teclado de reemplazo en {substitute.join(", ")}.</p>}
    <div className={css.row}>
      <button className={button} aria-pressed={player.metronome()} onClick={player.toggleClick}>Metrónomo</button>
      <button className={button} aria-pressed={range.countIn} disabled={active || !!invalid}
        onClick={()=>player.setRange({...range,countIn:!range.countIn})}>Cuenta previa</button>
      <button className={button} aria-pressed={range.repeat} disabled={!!invalid} onClick={toggleLoop}>
        {active && range.repeat ? "Salir del bucle" : "Repetir"}
      </button>
      <span>{range.first===0 && range.last===plan.starts.length-1 ? "Pieza completa" : "Tramo "+first+" – "+last}</span>
    </div>
    <details className={css.details}>
      <summary>Elegir tramo</summary>
      <p>Usá el número de aparición para distinguir los compases repetidos. Al cambiar el tramo se detiene la reproducción.</p>
      <div className={css.fields}>
        <label className={ui.label}>Desde
          <input className={control} type="number" min={1} max={plan.starts.length} value={first}
            onChange={e=>change(e.target.value,last)} />
        </label>
        <label className={ui.label}>Hasta inclusive
          <input className={control} type="number" min={1} max={plan.starts.length} value={last}
            onChange={e=>change(first,e.target.value)} />
        </label>
        {plan.sections.length>0 && <label className={ui.label}>Sección
          <select className={control} value="" onChange={e=>{
            const section = plan.sections[Number(e.target.value)];
            change(String(section.first+1),String(section.last+1));
          }}>
            <option value="" disabled>Elegir sección</option>
            {plan.sections.map((s,i)=><option key={i} value={i}>{s.name} · {s.first+1} – {s.last+1}</option>)}
          </select>
        </label>}
        <button className={ui.button} onClick={()=>change("1",String(plan.starts.length))}>Usar toda la pieza</button>
      </div>
    </details>
    {invalid && <p role="alert" className={css.warning}>{invalid}</p>}
    <Mixer plan={plan} player={player} mix={mix}/>
  </section>;
}

export default function ScorePlayer(props: Props) {
  // The room remounts on revision changes. Confirming a different part
  // keeps this timeline, the current position and the underlying mix.
  const [ready] = useState(()=>{
    try {
      const plan = performancePlan(props.piece);
      return { plan, player: scoreTransport(plan,props.audio.bus) };
    } catch {
      return null;
    }
  });
  if (!ready) return <p role="status">El recorrido o el tempo no se pudo resolver. Podés revisar las pistas sin reproducir.</p>;
  return <Deck {...props} {...ready}/>;
}
