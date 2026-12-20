import { useCallback, useEffect, useRef, useState } from "react";
import type { createPlayer } from "./audio";
import type { Lesson, Position } from "./course";
import { pitch } from "./practice";
import styles from "./bass.module.css";
import ui from "../../components/workspace-screen.module.css";

export function useInstruments() {
  const [beat, setBeat] = useState(-1);
  const [muted, setMuted] = useState(false);
  const player = useRef<ReturnType<typeof createPlayer> | null>(null);
  const generation = useRef(0);
  const stop = useCallback(() => {
    generation.current++;
    player.current?.stop();
    player.current = null;
    setBeat(-1);
    setMuted(false);
  }, []);
  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, [stop]);
  async function play(bpm: number, note?: number) {
    const current = generation.current;
    const { createPlayer } = await import("./audio");
    if (generation.current !== current || document.hidden) return;
    player.current ??= createPlayer(setBeat, () => setMuted(true));
    if (note) player.current.note(note);
    else player.current.start(bpm);
  }
  return { beat, muted, play, stop, tempo: (value: number) => player.current?.tempo(value) };
}
type Instruments = ReturnType<typeof useInstruments>;

export function Metronome({ audio, bpm, onTempo }: {
  audio: Instruments; bpm: number; onTempo: (value: number) => void;
}) {
  const playing = audio.beat >= 0;
  function update(value: number) {
    if (!Number.isInteger(value) || value < 40 || value > 200) return;
    audio.tempo(value);
    onTempo(value);
  }
  return <div className={styles.metronome}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className={ui.panelTitle}>Metrónomo</h3>
      <div className="flex gap-2" aria-label="Pulsos del compás">
        {[1,2,3,4].map(n => <span key={n} className={styles.pulse} data-on={audio.beat % 4 === n - 1}>{n}</span>)}
      </div>
    </div>
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2">
        <button className={ui.button} aria-label="Bajar tempo" disabled={bpm === 40} onClick={() => update(bpm - 1)}>−</button>
        <output className="w-16 text-center font-mono text-sm">{bpm} BPM</output>
        <button className={ui.button} aria-label="Subir tempo" disabled={bpm === 200} onClick={() => update(bpm + 1)}>+</button>
      </div>
      <input aria-label="Tempo en BPM" className="h-10 w-24 flex-1 accent-(--accent)" type="range" min={40} max={200} value={bpm} onChange={e => update(e.target.valueAsNumber)} />
      <button className={ui.button} onClick={() => playing ? audio.stop() : void audio.play(bpm)}>{playing ? "Detener clic" : "Iniciar clic"}</button>
    </div>
    {audio.muted && <p role="status" className="mt-2">No hay sonido disponible. Seguí el pulso visual.</p>}
  </div>;
}

const strings = [1,2,3,4];
function describe({string, fret}: Position) {
  return "Cuerda " + string + ", " + (fret ? "traste " + fret : "al aire") + ", " + pitch(string, fret).label;
}

export function Pattern({ lesson, beat }: { lesson: Lesson; beat: number }) {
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
        return <div key={i} className={styles.column} data-active={beat % (lesson.bars.length * 4) === index * 4 + n}>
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
            onClick={() => { select({string,fret}); void audio.play(0, note.hz); }}>
            <span>{note.letter}</span>
          </button>;
        }))}
      </div>
    </div>
    <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
      {[4,3,2,1].map(s => <span key={s}>{s}.ª {pitch(s,0).label}</span>)}
      <button className="min-h-7 underline underline-offset-4" onClick={audio.stop}>Detener sonido</button>
    </div>
  </section>;
}
