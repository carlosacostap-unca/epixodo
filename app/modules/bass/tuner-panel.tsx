import { memo, useEffect, useState, useSyncExternalStore } from "react";
import type { BassTuner } from "./tuner";
import { strings, tuning, type Mode } from "./tuning";
import styles from "./tuner.module.css";

const modes = { auto: "Automático", manual: "Manual", chromatic: "Cromático" };
const prompts = {
  off: "Preparando el afinador…",
  disconnected: "Conectá el bajo o afiná de oído.",
  unavailable: "Análisis no disponible. Usá las referencias de oído.",
  calibrating: "Completá la calibración de entrada.",
  starting: "Preparando la lectura…",
  playing: "Detené la reproducción para afinar.",
  failed: "No se pudo reproducir la referencia.",
  reference: "Escuchá la referencia",
  waiting: "Apagá las cuerdas y volvé a tocar.",
  unstable: "Señal inestable. Tocá una sola nota.",
  silent: "Sin señal. Tocá una cuerda.",
};
const frequency = (hz: number) => hz.toFixed(2).replace(".", ",") + " Hz";
function deviationText(value: number) {
  const rounded = Math.round(value * 10) / 10;
  return (rounded > 0 ? "+" : "") + rounded.toFixed(1).replace(".", ",") + " cents";
}

const marks = Array.from({ length: 41 }, (_,i) =>
  <i key={i} data-size={i % 10 === 0 ? "large" : i % 2 ? "small" : "medium"} />);
function Scale({ deviation }: { deviation?: number }) {
  return <div aria-hidden="true" className={styles.scale}>
    <div className={styles.ticks}>
      {marks}
      {deviation !== undefined && <span style={{left: Math.max(0,Math.min(100,50+deviation)) + "%"}} />}
    </div>
    <div className={styles.numbers}><span>−50</span><span>−25</span><span>0</span><span>+25</span><span>+50</span></div>
  </div>;
}

function TunerPanel({ tuner, stopMusic }: { tuner: BassTuner; stopMusic: () => void }) {
  const [mode, setMode] = useState<Mode>("auto");
  const [selected, select] = useState(4);
  const reading = useSyncExternalStore(tuner.subscribe, tuner.snapshot, tuner.snapshot);
  useEffect(() => tuner.start(), [tuner]);
  const result = reading.status === "note" ? tuning(reading, mode, selected) : undefined;
  const instruction = reading.status === "note" ? result!.instruction : prompts[reading.status];
  const playing = reading.status === "reference" ? strings.find(s => s.string === reading.string) : undefined;
  const current = mode === "manual" ? strings.find(s => s.string === selected) : result?.target;
  const label = playing?.label ?? result?.measured.label;
  return <section aria-label="Afinador de bajo" className={styles.panel}>
    <div className={styles.display} data-tuned={instruction === "Afinada"}>
      <div className={styles.modes} role="group" aria-label="Modo de afinación">
        {(Object.keys(modes) as Mode[]).map(key => <button key={key} aria-pressed={mode === key}
          onClick={() => setMode(key)}>{modes[key]}</button>)}
      </div>
      <p className={styles.target}>{mode === "chromatic" ? "Nota libre · Mi1 a Sol3" :
        current ? "Objetivo · " + current.string + ".ª cuerda · " + current.label : "Tocá una cuerda al aire"}</p>
      <p className={styles.note}>{label ?? "—"}</p>
      <div className={styles.data}>
        <span>{reading.status === "note" ? frequency(reading.hz) : playing ? frequency(playing.hz) : "— Hz"}</span>
        <span>{result?.deviation !== undefined ? deviationText(result.deviation) : "— cents"}</span>
      </div>
      <Scale deviation={result?.deviation} />
      <p className={styles.instruction} role="status" aria-atomic="true">
        {label && <span className="sr-only">{label}. </span>}{instruction}
      </p>
    </div>
    <div className={styles.references}>
      <h3>Cuerdas al aire</h3>
      <p>Elegí una cuerda para fijarla o escuchá cómo debe sonar.</p>
      {strings.map(ref => {
        const active = playing === ref;
        return <div className={styles.string} key={ref.string}>
          <button aria-label={"Fijar " + ref.label} aria-pressed={current === ref}
            onClick={() => { select(ref.string); setMode("manual"); }}>
            <span>{ref.string}.ª</span>
            <b>{ref.label}</b>
            <i style={{height: ref.string + "px"}} />
            <span>{frequency(ref.hz)}</span>
          </button>
          <button aria-label={active ? "Detener referencia" : "Escuchar " + ref.label}
            disabled={reading.status === "calibrating"} aria-pressed={active}
            onClick={() => {
              if (active) tuner.stopReference();
              else { stopMusic(); tuner.play(ref.string); }
            }}>
            <span aria-hidden="true">{active ? "■" : "▶"}</span>
          </button>
        </div>;
      })}
      <p>Buscá el centro de la escala. Si aparece «Subí», la nota está grave. Si dice «Bajá», está aguda.</p>
    </div>
  </section>;
}
export default memo(TunerPanel);
