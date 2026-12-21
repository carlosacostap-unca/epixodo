import { useState } from "react";
import { limits, type Sound } from "./amplifier";
import type { BassInput } from "./input";
import ui from "../../components/workspace-screen.module.css";
import styles from "./bass.module.css";
import amp from "./amplifier.module.css";

type State = ReturnType<BassInput["snapshot"]>;
const sounds = { direct: "Directo", clean: "Limpio", drive: "Saturado" };
const labels = {
  gain: ["Ganancia", "Intensidad de entrada"],
  bass: ["Graves", "Cuerpo del bajo"],
  middle: ["Medios", "Presencia de la nota"],
  treble: ["Agudos", "Brillo del ataque"],
  compression: ["Compresión", "Suaviza los picos"],
  volume: ["Volumen de mi bajo", "Nivel en auriculares"],
  extraDb: ["Refuerzo de escucha", "Para señales débiles"],
};
const effects = ["gain", "bass", "middle", "treble", "compression"] as const;

function Slider({ input, control, value, disabled }: {
  input: BassInput; control: keyof typeof labels; value: number; disabled?: boolean;
}) {
  const [min, max] = limits[control];
  const [name, hint] = labels[control];
  const unit = max === 100 ? value + "%" : (value > 0 ? "+" : "") + value + " dB";
  return <label className={amp.slider} data-output={control === "volume"}>
    <span>{control === "volume" ? "Volumen" : name}</span>
    <b>{unit}</b>
    <input type="range" min={min} max={max} value={value} aria-label={name} aria-valuetext={unit}
      disabled={disabled} onChange={e => input.adjust(control, e.target.valueAsNumber)} />
    <small>{hint}</small>
  </label>;
}

function Enable({ input, sound, label }: { input: BassInput; sound: Sound; label: string }) {
  const [confirm, setConfirm] = useState(false);
  if (!confirm) return <button className={ui.button + " " + ui.primary} onClick={() => setConfirm(true)}>{label}</button>;
  return <>
    <p className="basis-full" role="status">Usá auriculares con cable. Con micrófono y parlantes puede haber acople.
      Empezá al 15 % y subí de a poco.</p>
    <button className={ui.button + " " + ui.primary} onClick={() => {
      setConfirm(false);
      input.enable(sound);
    }}>Tengo auriculares · Activar</button>
    <button className={ui.button} onClick={() => setConfirm(false)}>Cancelar</button>
  </>;
}

export default function AmplifierPanel({ input, state }: { input: BassInput; state: State }) {
  const [open, setOpen] = useState(false);
  const { monitoring, sound, monitorError, overloaded, boost } = state;
  const direct = !open || sound === "direct";
  const db = Math.round(20 * Math.log10(Math.max(.0001, state.output.rms)));
  const level = db <= -80 ? "Silencio" : db + " dB";
  return <div className={amp.panel}>
    <div className={styles.row}>
      <button className={ui.button} aria-expanded={open} onClick={() => {
        if (open && !direct) input.mute();
        setOpen(!open);
      }}>
        <svg width="18" height="18" viewBox="0 0 18 18" stroke="currentColor" fill="none" strokeWidth="1.6" aria-hidden="true">
          <path d="M3 1v8m0 4v4M9 1v3m0 4v9m6-16v10m0 4v2M0 11h6m0-5h6m0 7h6" />
        </svg>
        {open ? monitoring && !direct ? "Apagar amplificador" : "Cerrar amplificador" : "Amplificador virtual"}
      </button>
      {!open && !monitoring && !monitorError && <Enable input={input} sound="direct" label="Escuchar mi bajo" />}
      {!monitoring && <span className="text-(--workspace-muted)">Escucha apagada</span>}
      {monitoring && <>
        <span className="font-semibold text-(--mint)">{sounds[sound]}</span>
        <div className={styles.reading}>
          <span role="meter" aria-label="Nivel de salida" aria-valuemin={-80} aria-valuemax={0}
            aria-valuenow={Math.min(0, db)} aria-valuetext={level}>
            <span style={{ width: Math.min(100, (db + 80) / .8) + "%" }} />
          </span>
          <span>Salida · {level}</span>
        </div>
        {boost > 1 && !state.directOnly && <span className="text-xs">Compensación · +{Math.round(20 * Math.log10(boost))} dB</span>}
      </>}
    </div>
    {monitorError && <div className={styles.row}>
      <p role="alert" className="text-orange-200">{monitorError}</p>
      <Enable input={input} sound="direct" label="Activar escucha directa" />
    </div>}
    {state.directOnly && <p role="status">El limitador no está disponible. Solo podés usar Directo sin refuerzo.</p>}
    {open && <div className={styles.row}>
      <div className={amp.modes} role="group" aria-label="Sonido de mi bajo">
        {(Object.keys(sounds) as Sound[]).map(key => <button key={key} aria-pressed={sound === key}
          onClick={() => input.selectSound(key)}>{sounds[key]}</button>)}
      </div>
      <p className="min-w-40 flex-1 text-sm text-(--workspace-muted)">{direct ? "Compará con tu bajo sin efectos." :
        sound === "clean" ? "Ajustá el tono sin distorsión." : "Subí la ganancia para sumar distorsión suave."}</p>
    </div>}
    {(open || monitoring) && <>
      <div className={amp.controls} data-direct={direct}>
        {direct ? <Slider control="extraDb" input={input} value={state.extraDb} disabled={!monitoring || state.directOnly} /> :
          effects.map(key => <Slider key={key} control={key} input={input} value={state[key]} />)}
        <Slider control="volume" input={input} value={state.volume} disabled={!monitoring} />
      </div>
      {open && <div className={styles.row}>
        {!monitoring && !monitorError && <Enable key={sound} input={input} sound={sound}
          label={direct ? "Escuchar en directo" : "Activar amplificador"} />}
        <button className={ui.button} onClick={() => input.reset()}>Restablecer y silenciar</button>
      </div>}
      {overloaded ? <p role="status" className="text-orange-200">El limitador está reduciendo los picos de salida.
        Bajá {direct ? "el refuerzo" : "la ganancia"} o el volumen de escucha.</p> :
        <p className="text-xs leading-relaxed text-(--workspace-muted)">Solo cambia el sonido de tu bajo.
          Si escuchás retardo, probá Directo o pulsá Silenciar para seguir con el afinador y la práctica.</p>}
      {open && <details className="text-xs leading-relaxed text-(--workspace-muted)">
        <summary className="cursor-pointer text-(--mint)">Datos de audio</summary>
        <p className="my-1 font-mono">{state.timing}</p>
        <p>El navegador informa parte del retardo. La compresión puede sumar unos milisegundos.
          Calibrar el ritmo ajusta la evaluación y no cambia lo que escuchás.</p>
      </details>}
    </>}
  </div>;
}
