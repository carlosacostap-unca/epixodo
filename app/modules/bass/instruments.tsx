import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createPlayer, idle, type Playback } from "./audio";
import { bandsFor, grooves, keys, type Band, type Style } from "./band";
import { BandMute, Channels, Chords } from "./band-room";
import { createAudioBus } from "./context";
import { createInput } from "./input";
import { createCapture } from "./recording/capture";
import { createTuner } from "./tuner";
import { createCoach } from "./coach";
import { ReportSummary, Review } from "./report";
import { maxRounds, type PracticeReport } from "./evaluation";
import { Tablature, describe } from "./tablature";
import { beatLabel, manualReason, sequence } from "./sequence";
import { initialMix, timbres, type Mix, type Timbre } from "./sounds";
import type { Lesson, Position } from "./course";
import { pitch } from "./practice";
import styles from "./bass.module.css";
import ui from "../../components/workspace-screen.module.css";

export function useInstruments() {
  const [playback, display] = useState<Playback>(idle);
  const [message, setMessage] = useState("");
  const [bus] = useState(createAudioBus);
  const [input] = useState(() => createInput(bus));
  const [capture] = useState(() => createCapture(input));
  const [player] = useState(() => createPlayer(bus, display, setMessage, capture));
  const [tuner] = useState(() => createTuner(input, bus));
  const [coach] = useState(() => createCoach(input, player));
  useEffect(() => coach.watch(), [coach]);
  const [timbre, setTimbre] = useState<Timbre>("clean");
  const [mix, setMix] = useState(initialMix);
  const [last, remember] = useState(initialMix);
  const [muted, setMuted] = useState(false);
  const stopMusic = useCallback(() => {
    bus.interruptScore();
    tuner.stopReference();
    player.stop();
    player.stopPreview();
  }, [bus, player, tuner]);
  const stop = useCallback(() => {
    capture.stop("Se interrumpió la práctica o la entrada.");
    stopMusic();
    input.disconnect();
  }, [input, stopMusic, capture]);
  useEffect(() => {
    const hide = () => { if (document.hidden) { capture.stop("La página dejó de estar visible."); stop(); } };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", stop);
    window.addEventListener("epixodo:logout", stop);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", stop);
      window.removeEventListener("epixodo:logout", stop);
      stop();
    };
  }, [stop, capture]);

  return {
    playback, message, player, input, tuner, coach, timbre, mix, stop, stopMusic, capture, bus,
    last, muted,
    silenceBand(value:boolean) { player.silenceBand(value); setMuted(value); },
    select(value: Timbre) { player.timbre(value); setTimbre(value); },
    level(key: keyof Mix, value: number) {
      if (value > 0) remember(current=>({...current,[key]:value}));
      player.volume(key, value);
      setMix(current => ({ ...current, [key]: value }));
    },
  };
}
export type Instruments = ReturnType<typeof useInstruments>;

function Mixer({ audio, band, attempt }: { audio: Instruments; band?: Band; attempt:boolean }) {
  return <details className={styles.mixer}>
    <summary>{band ? "Mezcla de la banda y el clic" : "Mezcla de bajo, clic y batería"}</summary>
    <Channels audio={audio} band={band} attempt={attempt} />
    {band && attempt && <p className={styles.caption}>El bajo guía se silencia al tocar. Usá «Escuchar ejercicio» para oírlo.</p>}
  </details>;
}

export function Exercise({ lesson, audio, bpm, onTempo, attached, attach, free }: {
  lesson: Lesson; audio: Instruments; bpm: number; onTempo: (value: number) => void;
  attached?: PracticeReport | null; attach?: (value: PracticeReport | null) => void;
  free:()=>void;
}) {
  const options = bandsFor(lesson);
  const [style,setStyle] = useState<Style>();
  const band = options.find(b=>b.style===style);
  const { player, playback, message, input, coach } = audio;
  const state = useSyncExternalStore(coach.subscribe, coach.snapshot, coach.snapshot);
  const status = useSyncExternalStore(input.subscribe, () => input.snapshot().status, () => "off");
  const [guideOnly, setGuideOnly] = useState(false);
  const [adaptive, setAdaptive] = useState(false);
  const coaching = state.status !== "idle";
  const calibrating = state.status === "timing";
  const ready = status === "ready";
  const last = state.lesson === lesson.id ? state.last : undefined;
  const [speed, setSpeed] = useState(1);
  const [range, setRange] = useState({ first: 0, last: lesson.bars.length - 1, repeat: false, countIn: false });
  const effective = speed * bpm;
  const manual = manualReason(lesson,range,effective);
  const evaluate = ready && !guideOnly && !manual;
  const canAdapt = evaluate && speed === 1 && state.delay !== null;
  const drill = state.drill;
  const section = drill ? { ...range, first:drill.bar, last:drill.bar, repeat:false } : range;
  const playing = !coaching && playback.state !== "idle" && !playback.standalone;
  const event = playback.event;
  const counting = event?.bar === -1;
  const play = () => player.play({ lesson, steps: sequence(lesson, range), band, bpm: effective, repeat: range.repeat, countIn: range.countIn });
  function perform(segment = range, timing = false) {
    audio.stopMusic();
    coach.start(lesson, segment, effective, timing ? "timing" : evaluate ? "scored" : "guided",
      !timing && adaptive && canAdapt && !segment.repeat,style);
  }
  function repeatBar(bar: number) {
    const segment = { ...range, first: bar, last: bar, repeat: false };
    setRange(segment);
    perform(segment);
  }
  function resumeOriginal() {
    if (!last) return;
    const { first, last: end, bpm: target } = last.report;
    const original = { ...range, first, last:end, repeat:false };
    audio.stopMusic();
    setRange(original);
    setSpeed(1);
    onTempo(target);
    coach.start(lesson,original,target,evaluate ? "scored" : "guided",adaptive && evaluate && state.delay !== null,style);
  }
  const steps = sequence(lesson,section);
  const upcoming = steps.slice(Math.max(0,(event?.index ?? -1)+1)).find(step => step.note && !step.note.hold)
    ?? (section.repeat ? steps.find(step=>step.note) : undefined);
  const nextBeat = upcoming && (Math.floor(upcoming.beat)+1) + (upcoming.beat % 1 ? " " + beatLabel(upcoming.beat) : "");
  function update(value: number) {
    if (!Number.isInteger(value) || value < 40 || value > 200) return;
    player.tempo(playing ? value * speed : value);
    onTempo(value);
  }
  const active = playing && playback.state === "playing";
  const controls = <>
    <button className={styles.listen} disabled={playing && playback.state === "loading"}
      onClick={() => {
        if (active) { input.mute(); player.pause(); }
        else if (playback.state === "paused") player.resume();
        else play();
      }}>
      <span aria-hidden="true">{active ? "Ⅱ" : "▶"}</span>
      {active ? "Pausar ejemplo" : playback.state === "paused" ? "Retomar ejemplo" :
        playing && playback.state === "loading" ? "Cargando…" : "Escuchar ejercicio"}
    </button>
    <button className={styles.perform} onClick={() => {
      if (coaching) { input.mute(); player.stop(); }
      else perform();
    }}
      disabled={status === "noise" || status === "notes"}>
      {coaching ? (drill ? "Detener repaso" : calibrating ? "Cancelar calibración" : "Pausar intento") : "Tocar"}
    </button>
  </>;
  const cue = <>
    {band && !calibrating && <Chords band={band} range={section} event={playback.standalone ? undefined : event} />}
    {drill && <div className={styles.row} role="status">
      <strong>Repaso · Compás {drill.bar+1} · {drill.bpm} BPM</strong>
      <span>Vuelta {drill.round} de {maxRounds} · Objetivo {drill.target} BPM</span>
    </div>}
    {(coaching || (playing && event)) && <div className={styles.cue}>
      <strong>{!event || counting ? "Cuenta previa · " + (event ? event.beat+1 : "…") + " / 4" :
        calibrating ? "Mi al aire · " + (event.index+1) + " / 8" :
        "Compás " + (event.bar+1) + " · " + (event.note ? describe(event.note) : "Apagá las cuerdas")}</strong>
      <span>{calibrating ? "Tocá Mi en cada clic después de los cuatro pulsos." :
        (playing ? (active ? "Ejemplo" : "Ejemplo en pausa") : state.status === "scored" ? "Con evaluación" : "Solo guía") + (upcoming?.note ?
          " · Sigue en compás " + (upcoming.bar+1) + ", pulso " + nextBeat + " · " + describe(upcoming.note) : " · Fin del tramo")}</span>
    </div>}
  </>;
  return <>
    <div className={styles.transport}>
      <div className={styles.row}>
        {options.length ? <label>Banda
          <select aria-label="Banda de la lección" className={ui.control + " px-2"} value={style ?? ""}
            onChange={e=>{
              audio.stopMusic();
              const next = options.find(b=>b.style===e.target.value);
              setStyle(next?.style);
              if (next) setRange({...range,countIn:true});
            }}>
            <option value="">Sin banda</option>
            {options.map(b=><option key={b.style} value={b.style}>{grooves[b.style].title} · {keys[b.key]}</option>)}
          </select>
        </label> : <span className={styles.caption}>Esta lección usa el acompañamiento básico.</span>}
        {band && <BandMute audio={audio} />}
        <button className="text-sm underline underline-offset-4" onClick={free}>Explorar en banda libre</button>
      </div>
      {band && <>
        <p className={styles.caption}>Acordes ajustados a la lección. Usá auriculares para que el micrófono no capte la banda.</p>
        <Mixer band={band} audio={audio} attempt={coaching} />
      </>}
      <div className={styles.row}>
        {controls}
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
            if (playing || coaching) player.tempo(bpm * s);
          }}>{s * 100}%</button>)}
        </div>
        <label><input type="checkbox" checked={range.countIn} onChange={e => setRange({...range, countIn:e.target.checked})} /> Cuenta previa</label>
        <label><input type="checkbox" checked={range.repeat} onChange={e => {
          if (e.target.checked) setAdaptive(false);
          player.loop(e.target.checked);
          setRange({...range, repeat:e.target.checked});
        }} /> Repetir</label>
      </div>
      {lesson.sections && <div className={styles.row}>
        <label>Ensayar
          <select className={ui.control + " px-2"} value={range.first + "-" + range.last} onChange={e => {
            player.stop();
            const [first,last] = e.target.value.split("-").map(Number);
            setRange({...range,first,last});
          }}>
            <option value={"0-" + (lesson.bars.length-1)}>Pieza completa</option>
            {lesson.sections.map(part => <option key={part.first} value={part.first + "-" + part.last}>
              {part.name} · {part.first+1}–{part.last+1}
            </option>)}
            {!(range.first === 0 && range.last === lesson.bars.length-1) &&
              !lesson.sections.some(part=>part.first === range.first && part.last === range.last) &&
              <option disabled value={range.first + "-" + range.last}>Tramo personalizado</option>}
          </select>
        </label>
      </div>}
      {lesson.bars.length > 1 && <div className={styles.row}>
        {(["first","last"] as const).map(edge => <label key={edge}>
          {edge === "first" ? "Desde el compás" : "Hasta el compás"}
          <select className={ui.control + " px-2"} value={range[edge]} onChange={e => {
            if (playing || coaching) player.stop();
            setRange({...range, [edge]: Number(e.target.value)});
          }}>{lesson.bars.map((_,n) => <option key={n} value={n}
            disabled={edge === "first" ? n > range.last : n < range.first}>{n+1}</option>)}</select>
        </label>)}
      </div>}
      {manual ? <p className={styles.caption}><strong>Solo guía · Autoevaluación</strong> · {manual}</p> :
      <div className={styles.row}>
        <label title="Requiere entrada y ritmo calibrados, con velocidad al 100 %">
          <input type="checkbox" checked={adaptive && canAdapt} disabled={coaching || !canAdapt}
            onChange={e=>{
              setAdaptive(e.target.checked);
              if (e.target.checked && range.repeat) {
                if (playing) player.loop(false);
                setRange({...range,repeat:false});
              }
            }} /> Repaso automático
        </label>
        <span className={styles.caption}>{canAdapt ? "Hasta 5 vueltas del compás difícil, en pasos de 5 BPM." :
          "Requiere entrada y ritmo calibrados al 100 % de velocidad."}</span>
        {ready && <>
          <label><input type="checkbox" checked={guideOnly} disabled={coaching} onChange={e=>setGuideOnly(e.target.checked)} /> Solo guía</label>
          <button className={ui.button} disabled={coaching} onClick={()=>perform(range,true)}>
            {state.delay === null ? "Calibrar ritmo" : "Recalibrar ritmo"}
          </button>
          {state.delay !== null && <label>Ajuste
            <input type="range" aria-label="Ajuste de ritmo en milisegundos" min={-500} max={500} step={1}
              value={state.delay} disabled={coaching} onChange={e=>coach.adjust(e.target.valueAsNumber)} />
            {state.delay} ms
          </label>}
        </>}
      </div>}
      {!coaching && !manual && <p className={styles.caption}>{!ready ?
        "Tocar te guía con cuatro pulsos de entrada. Para recibir correcciones, conectá el bajo y calibrá la entrada." :
        guideOnly ? "Vas a tocar sin calificación." : state.delay === null ?
        "Para medir el ritmo, usá auriculares y calibrá con ocho pulsaciones de Mi al aire, una por clic. El ajuste incluye tu reacción." :
        "Tocá con auriculares. El ajuste se resta al ataque de cada nota."}</p>}
      {!manual && !guideOnly && ready && !coaching && <p className={styles.caption}>
        El informe mide altura, ritmo calibrado y silencios. Revisá vos la digitación, los acentos y cuánto sostenés cada nota.
      </p>}
      {message && <p role="status" className={styles.caption}>{message}</p>}
    </div>
    <Tablature capture={audio.capture} lesson={lesson} playback={calibrating ? idle : playback} player={player} input={input}
      range={{...section,repeat:section.repeat && (playing || (!!band && state.status==="guided"))}} bpm={calibrating ? 60 : drill?.bpm ?? effective}
      controls={controls} cue={cue} scored={state.status === "scored"} drill={!!drill}
      message={state.lesson === lesson.id ? state.message : ""}
      resume={state.practiced && playback.state === "idle" ? resumeOriginal : undefined}
      corrections={state.lesson === lesson.id && (state.status === "scored" || playback.state === "idle") ? state.live : undefined} />
    {state.practiced && playback.state === "idle" && <div className={styles.review}>
      <h3 className={styles.kicker}>Último repaso · Tramo original a {last?.report.bpm} BPM</h3>
      <ReportSummary report={state.practiced.report} />
    </div>}
    {last && (playback.state === "idle" || drill) && <Review attempt={last} attached={attached} attach={attach}
      original={!!drill || !!state.practiced} repeat={repeatBar} />}
    {!last && attached && playback.state === "idle" && <div className={styles.review}>
      <p className={styles.kicker}>Informe adjunto</p>
      <ReportSummary report={attached} />
      {attach && <button className={ui.button} onClick={()=>attach(null)}>Quitar informe</button>}
    </div>}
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
      {!band && <Mixer audio={audio} attempt={coaching} />}
    </div>
  </>;
}

const strings = [1,2,3,4];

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
