import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Instruments } from "../instruments";
import Connection from "../connection";
import { earPlayer, type Cue, type Job } from "./audio";
import { levels, modes, round, type Mode, type Question } from "./music";
import { advance, prepare, type Action, type Round } from "./round";
import { Answers, Solution, Summary } from "./responses";
import ui from "../../../components/workspace-screen.module.css";
import base from "../bass.module.css";
import css from "./ear.module.css";

const primary = ui.button+" "+ui.primary;

function Progress({game}:{game:Round}) {
  return <div className={css.rail} aria-hidden="true">
    {game.questions.map((_,i)=>{
      const outcome = game.results[i]?.outcome;
      return <span key={i} data-outcome={outcome} data-current={game.results.length===i && game.phase!=="review"}>
        {outcome==="solo" ? "✓" : outcome==="helped" ? "✓+" : outcome==="skipped" ? "–" : outcome==="wrong" ? "×" : i+1}
      </span>;
    })}
  </div>;
}

export default function EarTraining({audio}:{audio:Instruments}) {
  const {bus,input,coach} = audio;
  const [player] = useState(()=>earPlayer(bus,input));
  const [mode,select] = useState<Mode>("notes");
  const [level,setLevel] = useState(0);
  const [volume,setVolume] = useState(audio.mix.bass);
  const [game,setGame] = useState<Round>();
  const [summary,keep] = useState<Round>();
  const [cue,setCue] = useState<Cue>();
  const [message,notify] = useState("");
  const [closed,close] = useState(false);
  const ready = useSyncExternalStore(input.subscribe,()=>input.snapshot().status==="ready",()=>false);
  const connected = useSyncExternalStore(input.subscribe,()=>!!input.snapshot().active,()=>false);
  const monitoring = useSyncExternalStore(input.subscribe,()=>input.snapshot().monitoring,()=>false);
  const delay = useSyncExternalStore(coach.subscribe,()=>coach.snapshot().delay,()=>null);
  const title = useRef<HTMLHeadingElement>(null);
  const tap = useRef<HTMLButtonElement>(null);
  const tapping = cue?.kind==="tap";
  const review = game?.phase==="review";
  const result = game?.results.at(-1);
  const question = review ? result?.question : game?.questions[game.results.length];

  useLayoutEffect(()=>{
    if (game?.phase==="ready" || game?.phase==="summary") title.current?.focus();
  },[game?.phase]);

  useEffect(()=>{
    function hide() {
      if (!document.hidden) return;
      player.stop();
      setCue(undefined);
      notify("La pestaña se ocultó. Volvé a escuchar cuando estés listo. Se conserva el intento.");
    }
    function forget() {
      player.stop();
      setCue(undefined);
      setGame(undefined);
      keep(undefined);
      close(true);
    }
    document.addEventListener("visibilitychange",hide);
    window.addEventListener("epixodo:logout",forget);
    window.addEventListener("pagehide",forget);
    return ()=>{
      player.stop();
      document.removeEventListener("visibilitychange",hide);
      window.removeEventListener("epixodo:logout",forget);
      window.removeEventListener("pagehide",forget);
    };
  },[player]);
  useEffect(()=>{
    if (!tapping) return;
    tap.current?.focus();
    function key(event:KeyboardEvent) {
      if (event.code!=="Space" || event.altKey || event.metaKey || event.ctrlKey) return;
      event.preventDefault();
      if (!event.repeat) player.tap();
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[player,tapping]);

  function dispatch(action:Action) {
    setGame(current=>current && advance(current,action));
  }
  function stop() {
    player.stop();
    setCue(undefined);
    notify("");
  }
  function begin(questions?:Question[]) {
    stop();
    audio.stopMusic();
    keep(questions ? game : undefined);
    setGame(prepare(questions ?? round(mode,level,Math.floor(Math.random()*4294967296))));
  }
  function run(job:Job) {
    notify("");
    player.run(job,volume,{
      cue:setCue,
      fail(text) {setCue(undefined);notify(text);},
      done(answer) {
        setCue(undefined);
        if (job.kind==="listen") dispatch({type:"heard"});
        else if (answer) dispatch({type:"submit",answer});
      },
    });
  }
  function compare(sounds:number[],kind:Mode) { run({kind:"compare",sounds,mode:kind}); }
  function next() {
    stop();
    if (summary) {setGame(summary);keep(undefined);}
    else dispatch({type:"next"});
  }
  if (closed) return null;

  return <section className={css.room} aria-label="Entrenamiento auditivo">
    {!game && <Connection input={input} tuner={audio.tuner} stopMusic={audio.stopMusic} />}
    <div className={ui.panel+" "+css.stage}>
      <div className={css.top}>
        <div>
          <p className={base.kicker}>Oído · Práctica libre</p>
          <h2 ref={title} tabIndex={-1} className={base.title}>{!game ? "Entrenamiento auditivo" : modes[mode][0]}</h2>
        </div>
        {game && <div className={css.actions}>
          {monitoring && <button className={ui.button} onClick={()=>input.mute()}>Silenciar</button>}
          {connected && <button className={ui.button} onClick={input.disconnect}>Desconectar</button>}
          <button className={css.link} onClick={()=>{stop();setGame(undefined);keep(undefined);}}>
            {game.phase==="summary" ? "Cambiar modalidad" : "Cerrar ronda"}</button>
        </div>}
      </div>
      {!game ? <>
        <p>Cinco preguntas con pistas y comparación de sonidos. Podés responder sin micrófono.</p>
        <div className={css.modes} role="group" aria-label="Modalidad">
          {(Object.keys(modes) as Mode[]).map(key=><button key={key} aria-pressed={mode===key}
            onClick={()=>select(key)}>
            <b>{modes[key][0]}</b><span>{modes[key][1]}</span>
          </button>)}
        </div>
        <div className={css.row}>
          <label>Nivel <select aria-label="Nivel" className={ui.control} value={level} onChange={e=>setLevel(Number(e.target.value))}>
            {levels.map((name,i)=><option key={i} value={i}>{name}</option>)}
          </select></label>
          <button className={primary} onClick={()=>begin()}>Comenzar ronda</button>
        </div>
        <p className={css.caption}>{["Empezá con cuerdas al aire, saltos ascendentes y frases de dos o tres notas.",
          "Sumá trastes, saltos descendentes, inversiones y frases de hasta cuatro notas.",
          "Usá los doce trastes, ambas inversiones, síncopas y frases de hasta cinco notas."][level]}</p>
        <p className={css.caption}>Usá auriculares para separar el ejemplo de tu bajo. Las rondas se descartan al salir y no suman minutos ni logros al curso.</p>
      </> : game.phase==="summary" ? <>
        <Summary results={game.results} repeat={q=>begin([q])} />
        <button className={primary} onClick={()=>begin()}>Otra ronda</button>
      </> : question && <>
        <div className={css.row}>
          <span className={css.counter}>{summary ? "Repaso" : "Pregunta "+(game.results.length+(review ? 0 : 1))+" de 5"} · {levels[level]}</span>
          <Progress game={game} />
        </div>
        <h3 className={css.question}>{question.prompt}</h3>
        <div className={css.row}>
          {!cue && !review && <>
            <button className={primary} onClick={()=>run({kind:"listen",mode,sounds:question.sounds})}>
              <span aria-hidden="true">▶ </span>{game.phase==="ready" ? "Escuchar reto" : "Volver a escuchar"}</button>
            {mode!=="rhythm" && <button className={ui.button} onClick={()=>compare([33],"notes")}>Referencia · La1</button>}
          </>}
          {cue && <>
            <strong role="status">{cue.text}</strong>
            <button className={ui.button} onClick={stop}>Detener</button>
          </>}
          <label className={css.volume}>Volumen
            <input type="range" aria-label="Volumen del reto" min="0" max="100" value={volume} disabled={!!cue}
              onChange={e=>setVolume(e.target.valueAsNumber)} />
            {volume}%
          </label>
        </div>
        {cue && (tapping || cue.kind==="instrument") && <>
          {mode==="rhythm" && <div className={css.pulses} aria-hidden="true">
            {[0,1,2,3].map(i=><b key={i} data-on={cue.beat===i}>{i+1}</b>)}
          </div>}
          {tapping && <button className={css.pad} ref={tap} onPointerDown={()=>player.tap()}
            onClick={e=>{if (!e.detail) player.tap();}} data-active={cue.active}>
            {cue.active ? "Marcá el ritmo" : "Esperá la cuenta"} · Espacio</button>}
        </>}
        {message && <p className={css.warning} role="alert">{message}</p>}
        {!cue && game.phase==="ready" && <p className={css.caption}>{mode==="rhythm" ?
          "Escuchá cuatro pulsos a 75 BPM. Distinguí los ataques del bajo del clic." :
          "Si necesitás un punto de partida, escuchá primero La1, la tercera cuerda al aire."}</p>}
        {!cue && game.phase==="answer" && <>
          {game.previous && <p role="status" className={css.warning}>No coincidió. Podés volver a escuchar y hacer un segundo intento.</p>}
          {question.hints.slice(0,game.hints).map(h=><p key={h} className={css.hint}>Pista · {h}</p>)}
          <Answers key={game.previous ? "retry" : "first"} q={question} ready={ready} calibrated={delay!==null}
            submit={answer=>{notify("");dispatch({type:"submit",answer});}}
            play={kind=>run({kind,question,delay})} />
          <div className={css.row}>
            <button className={ui.button} disabled={game.hints===question.hints.length}
              onClick={()=>dispatch({type:"hint"})}>{game.hints ? "Otra pista" : "Pedir pista"}</button>
            <button className={css.link} onClick={()=>{notify("");dispatch({type:"reveal"});}}>Revelar solución</button>
          </div>
        </>}
        {review && result && <>
          <Solution result={result} listen={compare} />
          <button className={primary} onClick={next}>{summary ? "Volver al resumen" :
            game.results.length===game.questions.length ? "Ver resumen" : "Siguiente pregunta"}</button>
        </>}
      </>}
    </div>
  </section>;
}
