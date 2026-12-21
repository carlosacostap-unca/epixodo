import { useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import type { BassTuner } from "./tuner";
import type { BassInput } from "./input";
import ui from "../../components/workspace-screen.module.css";
import styles from "./bass.module.css";

const Tuner = dynamic(() => import("./tuner-panel"));

function ListenButton({ input }: { input: BassInput }) {
  const [confirm, setConfirm] = useState(false);
  return confirm ? <>
    <p>Usá auriculares para evitar acoples. Empezá con el volumen bajo.</p>
    <button className={ui.button + " " + ui.primary} onClick={() => input.listen(true, 15)}>Tengo auriculares · Activar</button>
    <button className={ui.button} onClick={() => setConfirm(false)}>Cancelar</button>
  </> : <button className={ui.button} onClick={() => setConfirm(true)}>Escuchar mi bajo</button>;
}

export default function Connection({ input, tuner, stopMusic }: { input: BassInput; tuner: BassTuner; stopMusic: () => void }) {
  const [showTuner, setShowTuner] = useState(false);
  const state = useSyncExternalStore(input.subscribe, input.snapshot, input.snapshot);
  const { status, level, monitoring } = state;
  const open = status !== "off" && status !== "error";
  const testing = status === "noise" || status === "notes";
  const db = Math.round(20 * Math.log10(Math.max(0.001, level.rms)));
  const clipped = level.peak >= 0.98;
  const strength = clipped ? "Saturación" : db <= -60 ? "Silencio" : db + " dB";
  const outputDb = Math.round(20 * Math.log10(Math.max(0.0001, state.output.rms)));
  return <section aria-label="Entrada de bajo" className={styles.connection}>
    <div className={styles.inputBar} data-active={open}>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{state.active ? "● Entrada activa" : "Tu bajo · USB o micrófono"}</h2>
          <p className="truncate text-xs text-(--workspace-muted)">{state.active ||
            "El permiso de micrófono incluye el cable USB. El audio se procesa acá, sin grabarlo."}</p>
        </div>
        {state.active && <div className={styles.reading}>
          <span role="meter" aria-label="Nivel de entrada" aria-valuemin={-60} aria-valuemax={0} aria-valuenow={Math.min(0,db)} aria-valuetext={strength}>
            <span style={{ width: Math.min(100, (db + 60) / 0.60) + "%" }} />
          </span>
          <span>{strength}</span>
        </div>}
      </div>
      <button className={ui.button} aria-expanded={showTuner} onClick={() => setShowTuner(!showTuner)}>
        <svg width="16" height="18" viewBox="0 0 16 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M4 1v7a4 4 0 0 0 8 0V1M8 12v5" />
        </svg>
        Afinador
      </button>
      {monitoring && <button className={ui.button} onClick={() => input.listen(false)}>Silenciar</button>}
      <button className={ui.button} onClick={() => open ? input.disconnect() : void input.connect()}>
        {open ? "Desconectar" : status === "error" ? "Reintentar conexión" : "Conectar bajo"}
      </button>
    </div>
    {open && <div className={styles.setup}>
      {status === "requesting" && <p role="status">Esperando la entrada de audio…</p>}
      {state.devices.length > 0 && <label className={styles.row}>Entrada
        <select aria-label="Entrada de audio" className={ui.control + " min-w-0 flex-1 px-2"}
          value={state.selected} onChange={e => void input.connect(e.target.value)}>
          <option value="" disabled>Elegí el cable, la interfaz o el micrófono</option>
          {state.devices.map(device => <option key={device.id} value={device.id}>{device.name}</option>)}
        </select>
      </label>}
      {status === "choosing" && <p>Buscá «Rocksmith USB Guitar Adapter» si usás el cable Real Tone.</p>}
      {state.active && <>
        {state.processing && <p>El navegador aplica procesamiento de voz. Puede cambiar el sonido del bajo.</p>}
        <div className={styles.row}>
          <p className="flex-1" role="status">
            {status === "noise" ? "Hacé silencio · " + state.remaining + " s" :
              status === "notes" ? "Tocá Mi al aire varias veces · " + state.remaining + " s" :
              state.issue || (status === "ready" ? "Señal lista. Ya podés practicar." :
                "Al calibrar, hacé silencio 2 segundos. Después tocá la cuerda Mi varias veces.")}
          </p>
          {!testing && <button className={ui.button} onClick={() => { stopMusic(); input.calibrate(); }}>
            {status === "ready" || state.issue ? "Repetir calibración" : "Calibrar entrada"}</button>}
        </div>
        {clipped && <p>La señal se recorta. Bajá el nivel de entrada.</p>}
        {!testing && <div className={styles.row}>
          {monitoring ? <>
            <label>Volumen de mi bajo
              <input type="range" value={state.volume} aria-label="Volumen de mi bajo" onChange={e => input.listen(true,e.target.valueAsNumber)} />
              {state.volume}%
            </label>
            <label>Refuerzo de escucha
              <input type="range" min={0} max={12} step={1} value={state.extraDb} aria-label="Refuerzo de escucha"
                aria-valuetext={state.extraDb + " dB"} onChange={e => input.listen(true, state.volume, e.target.valueAsNumber)} />
              +{state.extraDb} dB
            </label>
            <span className="font-mono text-xs text-(--mint)">Salida · {outputDb <= -80 ? "Silencio" : outputDb + " dB"}</span>
            {state.boost > 1 && <span>Compensación · +{Math.round(20 * Math.log10(state.boost))} dB</span>}
            <p className="basis-full">{state.output.peak >= .95 ? "Picos altos. Bajá el refuerzo o el volumen de escucha." :
              "Si todavía suena bajo, subí el refuerzo de a poco. Solo cambia lo que escuchás."}</p>
          </> : <>
            <ListenButton input={input} />
            <span className="text-(--workspace-muted)">Escucha apagada · El volumen de la mezcla solo controla el ejemplo.</span>
          </>}
        </div>}
      </>}
    </div>}
    {state.error && <p role="alert" className="mt-2 text-sm text-orange-200">{state.error}</p>}
    {showTuner && <Tuner tuner={tuner} stopMusic={stopMusic} />}
  </section>;
}
