import { useEffect, useRef, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { addAttempt, levels } from "./coach";
import { lessons } from "./course";
import { clock, goal, stageAt, stages } from "./day";
import { personalCards } from "./memory";
import { dueCards, introduce, recall } from "./review";
import type { DailyPlan } from "./daily";
import type { GuidedResults } from "./progress";
import type { createSession } from "./session";
import type { CallLog } from "./use-calls";
import Conversation from "./listening";
import Voice from "./voice";
import { SoundIcon, useSpeech } from "./audio";
import styles from "./english.module.css";

type Session = ReturnType<typeof createSession>;
type State = ReturnType<Session["snapshot"]>;
const primary = ui.button + " " + ui.primary;

function Warmup({ plan, state, session, result }: { plan: DailyPlan; state: State; session: Session; result: GuidedResults }) {
  const lesson = lessons.find(item => item.id === plan.lesson)!;
  const [position, setPosition] = useState(result.listening.length % plan.listen.length);
  const index = plan.listen[position];
  return <>
    <p className={styles.caption}>Frase {position + 1} de {plan.listen.length} · {plan.warmup}</p>
    <Conversation key={position} lesson={lesson} index={index} listening level={plan.level} last={false}
      record={right => {
        session.start();
        const progress = state.day.progress;
        const updated = introduce(addAttempt(progress, index, right ? "right" : "miss"), index, right, plan.date);
        const answers = progress.results[lesson.id].map((answer, i) => i === index ? right : answer);
        const listening = result.listening.slice();
        listening[position] = right;
        session.save({ ...updated, guided: { ...result, listening }, results: { ...updated.results, [lesson.id]: answers } });
      }} advance={() => setPosition((position + 1) % plan.listen.length)} />
  </>;
}

function Review({ plan, state, session, log }: { plan: DailyPlan; state: State; session: Session; log: CallLog }) {
  const audio = useSpeech(plan.level);
  const [visible, setVisible] = useState("");
  const [index, setIndex] = useState(0);
  const personal = personalCards(log.calls, plan.date)[0];
  const card = dueCards(state.day.progress, plan.date)[0];
  const id = personal ? personal.call.call_key + personal.index : card?.key ?? "practice" + index;
  const item = personal ? { answer: personal.note.target, meaning: personal.note.meaning, note: personal.note.tip }
    : card ? card.lesson.turns[card.index] : plan.phrases[index];
  function next(remembered: boolean) {
    session.start();
    audio.stop();
    if (personal) void log.rate(personal, remembered);
    else if (card) session.save(recall(state.day.progress, card.key, plan.date, remembered));
    else setIndex((index + 1) % plan.phrases.length);
    setVisible("");
  }
  return <>
    <p className={styles.caption}>{plan.review}</p>
    {log.ratingMessage && <p role="status" className={styles.caption}>{log.ratingMessage}</p>}
    <div className={styles.cue}>
      <p className={styles.speaker}>{personal ? "De tu llamada" : card ? "Repaso pendiente" : "Frase de hoy"}</p>
      <p className={styles.quote}>{item.meaning}</p>
      {visible !== id ? <button className={primary} onClick={() => { session.start(); setVisible(id); }}>Ver respuesta</button> :
        <>
          <p className={styles.model} lang="en">{item.answer}</p>
          <p>{item.note}</p>
          {audio.supported && <button className={styles.link} onClick={() => audio.speak(item.answer, true)}>
            <SoundIcon active={!!audio.playing}/> Escuchar despacio</button>}
          <div className={styles.row + " mt-3"}>
            {personal || card ? <>
              <button className={ui.button} disabled={log.rating} onClick={() => next(false)}>Necesité ayuda</button>
              <button className={primary} disabled={log.rating} onClick={() => next(true)}>Me salió sin ayuda</button>
            </> : <button className={primary} onClick={() => next(true)}>Siguiente frase →</button>}
          </div>
        </>}
    </div>
  </>;
}

function Finish({ plan, session, state, result, log }: {
  plan: DailyPlan; session: Session; state: State; result: GuidedResults; log: CallLog;
}) {
  const { quiz } = plan;
  const options = quiz.wrong.slice();
  options.splice(Number(plan.date.slice(-2)) % 3, 0, quiz.right);
  const last = log.calls.find(call => call.practice_date === plan.date);
  return <div className={styles.responses}>
    {result.quiz === null ? <>
      <h3 className={ui.panelTitle}>{quiz.prompt}</h3>
      {options.map(option => <button key={option} className={styles.option} lang="en" onClick={() => {
        session.start();
        session.save({ ...state.day.progress, guided: { ...result, quiz: option === quiz.right } });
      }}>{option}</button>)}
    </> : <div className={styles.assessment}>
      <h3 className={result.quiz ? styles.good : styles.notice}>{result.quiz ? "¡Lo lograste!" : "Para reforzar mañana"}</h3>
      <p className={styles.model} lang="en">{quiz.right}</p>
      <p>{quiz.tip}</p>
      <p className={styles.caption}>Decila en voz alta y cambiá un detalle para hacerla tuya.</p>
    </div>}
    <div className={styles.feedback}>
      <h3 className={ui.panelTitle}>Tu práctica de hoy</h3>
      {!!result.listening.length && <p>Escucha · {result.listening.filter(Boolean).length} de {result.listening.length} respuestas correctas</p>}
      {!!result.oral && <p>Voz · {result.clear} de {result.oral} intentos claros</p>}
      <p>Intervenciones de voz · {state.day.voice_turns}</p>
      {last?.summary.strength && <p>{last.summary.strength}</p>}
      <p><strong>Para mañana</strong><br/>{result.quiz === false ? quiz.tip :
        last?.summary.next ?? "Intentá usar «" + plan.phrases[2].answer + "» sin mirar el modelo."}</p>
    </div>
  </div>;
}

export default function Guided({ plan, owner, session, state, log, leave }: {
  plan: DailyPlan; owner: string; session: Session; state: State; log: CallLog; leave: (review: boolean) => void;
}) {
  const voice = useRef<{ pause: () => void }>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [held, setHeld] = useState<number | null>(null);
  const seconds = state.day.active_seconds;
  const index = held ?? stageAt(seconds);
  const current = stages[index];
  const lesson = lessons.find(item => item.id === plan.lesson)!;
  const result = state.day.progress.guided!;
  const last = log.calls.find(call => call.practice_date === plan.date);
  const pause = () => { voice.current?.pause(); session.pause(); };
  useEffect(() => {
    if (!document.hidden) title.current?.focus();
  }, [index]);
  return <main className={ui.screen + " " + styles.screen}>
    <div className={styles.frame}>
      <header className={ui.header}>
        <div className={ui.heading}>
          <h1 className={ui.title}>Inglés</h1>
          <div className={styles.timer}>
            <div>
              <p className="font-semibold tabular-nums">Hoy · {clock(seconds)} / 15:00</p>
              <progress className={styles.progress} aria-label="Tiempo de práctica" value={seconds} max={goal} />
            </div>
            {current && <button className={ui.button} disabled={seconds >= current.end} onClick={state.running ? pause : session.start}>
              {state.running ? "Pausar" : "Continuar"}</button>}
          </div>
        </div>
      </header>
      <div className={styles.layout}>
        <article className={ui.panel + " " + styles.practice}>
          <div className={styles.row}>
            <span className={styles.speaker}>{current ? "Paso " + (index + 1) + " de 5" : "Meta cumplida"}</span>
            {current && <span className={styles.countdown}>{clock(Math.max(0, current.end - seconds))}</span>}
          </div>
          <h2 className={styles.title + " mt-2 mb-3"} ref={title} tabIndex={-1}>{current?.title ?? "Completaste los 15 minutos"}</h2>
          {!plan.ai && <p className={styles.notice}>Hoy usamos el plan del curso adaptado a tu progreso porque la IA no pudo generar uno nuevo.</p>}
          <p className={styles.caption} role="status">{current && (seconds >= current.end
            ? "Terminá este intento para pasar al siguiente paso."
            : !state.running ? ["Pulsá Continuar para retomar la escucha.", "Grabá tu frase para iniciar el reloj o pulsá Continuar si vas a practicar sin micrófono.",
              "Iniciá la llamada o respondé por turnos para poner en marcha el reloj.", "Mostrá la respuesta para empezar o pulsá Continuar.",
              "Elegí una respuesta o pulsá Continuar."][index]
            : index === 2 ? "Al terminar este tramo se cierra la llamada y empieza el repaso." : "")}</p>
          {index === 0 && <Warmup plan={plan} state={state} session={session} result={result}/>}
          {(index === 1 || index === 2) && <>
            <p className={styles.task}>{index === 1 ? plan.speaking : "Intentá usar «" + plan.phrases[0].answer + "» y «" + plan.phrases[2].answer + "»."}</p>
            <Voice key={index} ref={voice} owner={owner} lesson={lesson} level={plan.level} daily={plan}
              initialTurn={index === 1 ? result.phrase : undefined} onHold={setHeld}
              onPhrase={phrase => session.save({ ...state.day.progress, guided: { ...result, phrase } })}
              start={() => { if (stageAt(session.snapshot().day.active_seconds) === index) session.start(); }}
              spoken={session.spoken} starting={log.dismiss} ended={(lesson, lines) => {
                if (stageAt(session.snapshot().day.active_seconds) === 2) session.pause();
                log.ended(lesson, lines);
              }}/>
          </>}
          {index === 3 && <Review plan={plan} session={session} state={state} log={log}/>}
          {index >= 4 && <Finish plan={plan} session={session} state={state} result={result} log={log}/>}
          {log.pending > 0 && <p className={styles.task} role="status">Guardando el resumen de la llamada…</p>}
          {log.message && <p className={styles.caption}>{log.message}</p>}
          {log.failed.map(item => <button className={styles.link} key={item.call_key} onClick={() => log.save(item)}>Reintentar resumen pendiente</button>)}
          {index >= 3 && last && <p className={styles.caption + " mt-3"}>Última llamada · {last.summary.notes.length} correcciones guardadas</p>}
          {state.error && <p role="alert" className={styles.notice}>{state.error} <button onClick={session.retry}>Reintentar</button></p>}
          {state.localError && <p className={styles.notice}>Esperá la confirmación del guardado antes de salir.</p>}
          <div className={styles.row + " mt-5"}>
            <button className={styles.link} onClick={() => leave(false)}>Volver a práctica libre</button>
            {index >= 3 && <button className={styles.link} onClick={() => leave(true)}>Ver historial y repasos</button>}
          </div>
        </article>
        <aside className={ui.panel + " overflow-hidden"}>
          <div className={styles.coach}>
            <span className={styles.speaker}>Tu objetivo · {levels[plan.level]}</span>
            <h2 className={ui.panelTitle}>{plan.goal}</h2>
            <p className={styles.caption}>{plan.reason}</p>
          </div>
          <ol className={styles.steps}>{stages.map((stage, i) =>
            <li key={stage.title} aria-current={i === index ? "step" : undefined}>
              <span>{i < index ? "✓" : i + 1}</span>{stage.title}
              <small>{(stage.end - (stages[i-1]?.end ?? 0)) / 60} min</small>
            </li>)}</ol>
          <p className={styles.storage}>{state.pending ? "Guardado pendiente" : "Plan y progreso guardados en PocketBase"}</p>
        </aside>
      </div>
    </div>
  </main>;
}
