import { useCallback, useEffect, useState } from "react";
import { createPlayer, idle, type Playback } from "./audio";
import { createAudioBus } from "./context";
import { createInput } from "./input";
import { createTuner } from "./tuner";
import { sequence } from "./sequence";
import { initialMix, timbres, type Mix, type Timbre } from "./sounds";
import type { Lesson, Position } from "./course";
import { pitch } from "./practice";
import styles from "./bass.module.css";
import ui from "../../components/workspace-screen.module.css";

export function useInstruments() {
  const [playback, display] = useState<Playback>(idle);
  const [message, setMessage] = useState("");
  const [bus] = useState(createAudioBus);
  const [player] = useState(() => createPlayer(bus, display, setMessage));
  const [input] = useState(() => createInput(bus));
  const [tuner] = useState(() => createTuner(input, bus));
  const [timbre, setTimbre] = useState<Timbre>("clean");
  const [mix, setMix] = useState(initialMix);
  const stopMusic = useCallback(() => {
    tuner.stopReference();
    player.stop();
    player.stopPreview();
  }, [player, tuner]);
  const stop = useCallback(() => {
    stopMusic();
    input.disconnect();
  }, [input, stopMusic]);
  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    window.addEventListener("epixodo:logout", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("epixodo:logout", stop);
      stop();
    };
  }, [stop]);

  return {
    playback, message, player, input, tuner, timbre, mix, stop, stopMusic,
    select(value: Timbre) { player.timbre(value); setTimbre(value); },
    level(key: keyof Mix, value: number) {
      player.volume(key, value);
      setMix(current => ({ ...current, [key]: value }));
    },
  };
}
type Instruments = ReturnType<typeof useInstruments>;
const tracks = { bass: "Bajo", click: "Clic", drums: "Batería" };

function Mixer({ audio }: { audio: Instruments }) {
  const [last, remember] = useState(initialMix);
  return <details className={styles.mixer}>
    <summary>Mezcla de bajo, clic y batería</summary>
    <div className={styles.channels}>
      {(Object.keys(tracks) as (keyof Mix)[]).map(key => {
        const level = audio.mix[key];
        const label = tracks[key];
        return <div key={key}>
          <button aria-label={"Silenciar " + label} aria-pressed={!level} onClick={() => {
            if (level) remember({ ...last, [key]: level });
            audio.level(key, level ? 0 : last[key]);
          }}>{level ? label : label + " · Silencio"}</button>
          <input type="range" aria-label={"Volumen de " + label} value={level} onChange={e => audio.level(key, e.target.valueAsNumber)} />
          <span>{level}%</span>
        </div>;
      })}
    </div>
  </details>;
}

export function Exercise({ lesson, audio, bpm, onTempo }: {
  lesson: Lesson; audio: Instruments; bpm: number; onTempo: (value: number) => void;
}) {
  const { player, playback, message } = audio;
  const [speed, setSpeed] = useState(1);
  const [range, setRange] = useState({ first: 0, last: lesson.bars.length - 1, repeat: false, countIn: false });
  const effective = speed * bpm;
  const playing = playback.state !== "idle" && !playback.standalone;
  const event = playback.event;
  const counting = event?.bar === -1;
  const play = () => player.play({ steps: sequence(lesson, range), bpm: effective, repeat: range.repeat, countIn: range.countIn });
  function update(value: number) {
    if (!Number.isInteger(value) || value < 40 || value > 200) return;
    player.tempo(playing ? value * speed : value);
    onTempo(value);
  }
  const active = playing && playback.state === "playing";
  return <>
    <div className={styles.transport}>
      <div className={styles.row}>
        <button className={styles.listen} disabled={playing && playback.state === "loading"}
          onClick={() => active ? player.pause() : playback.state === "paused" ? player.resume() : play()}>
          <span aria-hidden="true">{active ? "Ⅱ" : "▶"}</span>
          {active ? "Pausar ejemplo" : playback.state === "paused" ? "Retomar ejemplo" :
            playing && playback.state === "loading" ? "Cargando…" : "Escuchar ejercicio"}
        </button>
        <button className={ui.button} onClick={play} aria-label="Reiniciar ejercicio" title="Reiniciar ejercicio"><span className="text-xl" aria-hidden="true">↺</span></button>
        <button className={ui.button} onClick={player.stop} disabled={!playing} aria-label="Detener ejercicio" title="Detener ejercicio">■</button>
        <select className={ui.control + " ml-auto px-3"} aria-label="Sonido de bajo" value={audio.timbre}
          onChange={e => audio.select(e.target.value as Timbre)}>
          {Object.entries(timbres).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className={styles.row}>
        <div className={styles.speeds} role="group" aria-label="Velocidad de reproducción">
          {[0.5,0.75,1].map(s => <button key={s} aria-pressed={speed === s} onClick={() => {
            setSpeed(s);
            if (playing) player.tempo(bpm * s);
          }}>{s * 100}%</button>)}
        </div>
        <label><input type="checkbox" checked={range.countIn} onChange={e => setRange({...range, countIn:e.target.checked})} /> Cuenta previa</label>
        <label><input type="checkbox" checked={range.repeat} onChange={e => {
          player.loop(e.target.checked);
          setRange({...range, repeat:e.target.checked});
        }} /> Repetir</label>
      </div>
      {lesson.bars.length > 1 && <div className={styles.row}>
        {(["first","last"] as const).map(edge => <label key={edge}>
          {edge === "first" ? "Desde el compás" : "Hasta el compás"}
          <select className={ui.control + " px-2"} value={range[edge]} onChange={e => {
            if (playing) player.stop();
            setRange({...range, [edge]: Number(e.target.value)});
          }}>{lesson.bars.map((_,n) => <option key={n} value={n}
            disabled={edge === "first" ? n > range.last : n < range.first}>{n+1}</option>)}</select>
        </label>)}
      </div>}
      {message && <p role="status" className={styles.caption}>{message}</p>}
    </div>
    <Pattern lesson={lesson} playback={playback} />
    <div className={styles.metronome}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={ui.panelTitle}>{counting ? "Cuenta previa" : "Metrónomo"}</h3>
        <span className="text-sm text-(--workspace-muted)">Ejemplo · {effective.toLocaleString("es-AR")} BPM</span>
        <div className="flex gap-2" aria-label="Pulsos del compás">
          {[1,2,3,4].map(n => <span key={n} className={styles.pulse} data-on={event && Math.floor(event.beat) === n - 1}>{n}</span>)}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button className={ui.button} aria-label="Bajar tempo" disabled={bpm === 40} onClick={() => update(bpm - 1)}>−</button>
          <output className="w-16 text-center font-mono text-sm">{bpm} BPM</output>
          <button className={ui.button} aria-label="Subir tempo" disabled={bpm === 200} onClick={() => update(bpm + 1)}>+</button>
        </div>
        <input aria-label="Tempo base en BPM" className="h-10 w-24 flex-1 accent-(--accent)" type="range" min={40} max={200} value={bpm} onChange={e => update(e.target.valueAsNumber)} />
        <button className={ui.button} onClick={() => {
          if (playback.standalone) player.stop();
          else { if (!audio.mix.click) audio.level("click", 50); void player.metronome(bpm); }
        }}>{playback.standalone ? "Detener clic" : playing ? "Solo clic" : "Iniciar clic"}</button>
      </div>
      <Mixer audio={audio} />
    </div>
  </>;
}

const strings = [1,2,3,4];
function describe({string, fret}: Position) {
  return "Cuerda " + string + ", " + (fret ? "traste " + fret : "al aire") + ", " + pitch(string, fret).label;
}

export function Pattern({ lesson, playback }: { lesson: Lesson; playback: Playback }) {
  const event = playback.event;
  return <div className={styles.score}>
    <div className="flex items-center justify-between gap-2 text-sm">
      <h3 className="font-semibold">Patrón de práctica</h3><span className="font-mono">4/4 · {lesson.bpm} BPM</span>
    </div>
    {lesson.bars.map((bar, index) => <div key={index} className={styles.bar} aria-label={"Compás " + (index + 1)}>
      <div aria-hidden="true" className={styles.column}><small>#{index + 1}</small>
        {strings.map(s => <span key={s} aria-hidden="true">{pitch(s, 0).name}</span>)}
      </div>
      {bar.map((note, i) => {
        const n = Math.floor(i * 4 / bar.length);
        const count = bar.length === 8 && i % 2 ? "y" : String(n + 1);
        return <div key={i} className={styles.column} data-active={event && event.bar >= 0 && (playback.standalone ? event.beat === n : event.bar === index && event.column === i)}>
          <span className="sr-only">{count + ", " + (note ? describe(note) : "silencio")}</span>
          <small aria-hidden="true">{count}</small>
          {strings.map(s => <span aria-hidden="true" key={s}>{note?.string === s && <b>{note.fret}</b>}</span>)}
          {!note && <strong aria-hidden="true">×</strong>}
        </div>;
      })}
    </div>)}
    <p className={styles.caption}>Leé de izquierda a derecha. La línea de abajo es Mi, la más gruesa. 0 indica cuerda al aire, los demás números indican el traste y × indica silencio.</p>
  </div>;
}

export function Fretboard({ audio }: { audio: Instruments }) {
  const [selected, select] = useState<Position>({ string: 4, fret: 0 });
  const frets = Array.from({length:13}, (_,i) => i);
  return <section className={ui.panel + " min-w-0 p-4 sm:p-5"}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className={ui.panelTitle}>Diapasón</h3>
      <output className="font-mono text-sm text-(--accent)">{describe(selected)}</output>
    </div>
    <p className={styles.caption}>Elegí una posición para escucharla. La cuerda más fina está arriba.</p>
    <div className="mt-3 overflow-x-auto pb-2">
      <div className={styles.neck}>
        {frets.map(f => <span key={f}>{f}</span>)}
        {strings.map(string => frets.map(fret => {
          const note = pitch(string, fret);
          const active = selected.string === string && selected.fret === fret;
          return <button key={string + "-" + fret} aria-pressed={active} aria-label={describe({string,fret})} style={{ "--gauge": string + "px" } as React.CSSProperties}
            onClick={() => { select({string,fret}); void audio.player.note({string, fret}); }}>
            <span>{note.letter}</span>
          </button>;
        }))}
      </div>
    </div>
    <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
      {[4,3,2,1].map(s => <span key={s}>{s}.ª {pitch(s,0).label}</span>)}
      <button className="min-h-7 underline underline-offset-4" onClick={audio.player.stopPreview}>Detener sonido</button>
    </div>
  </section>;
}
