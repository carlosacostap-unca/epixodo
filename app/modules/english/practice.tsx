import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import ui from "../../components/workspace-screen.module.css";
import { lessons, type Lesson } from "./course";
import { nextLesson, retry, type Results } from "./progress";
import Conversation from "./listening";
import LessonBook from "./lesson";
import GrammarBook from "./grammar-book";
import { additional } from "./additional";
import CoursePath from "./course-path";
import ExamScreen from "./exam-screen";
import { courseProgress } from "./syllabus";
import Guided from "./guided";
import VoiceClass from "./voice-class";
import type { DailyPlan } from "./daily";
import { hasSpeech, SoundIcon, useSpeech } from "./audio";
import { createSession } from "./session";
import { clock, goal, phase, stageAt, stages } from "./day";
import { addAttempt, goals, levels, recommend, type Level } from "./coach";
import Voice from "./voice";
import Recall from "./recall";
import { CallHistory, CallResult, PersonalRecall } from "./call-review";
import { labels, personalCards, type PersonalCard } from "./memory";
import { useCalls } from "./use-calls";
import { dueCards, introduce, recall, type Card } from "./review";
import styles from "./english.module.css";

const primary = ui.button + " " + ui.primary;


function Summary({ results, next, restart, select }: {
  results: Results; next?: Lesson; restart: (missedOnly: boolean) => void; select: (id: string) => void;
}) {
  const missed = results.filter(value => value === false).length;
  return <section className={styles.responses}>
    <h3 className={styles.model}>{results.length - missed} de {results.length} respuestas correctas</h3>
    <p>{missed ? "Volvé a intentar las frases que te costaron. Conservás tus aciertos."
      : next ? "¡Diálogo completo! Ya podés pasar a otra situación." : "¡Completaste todos los diálogos! Probá repetirlos solo con audio."}</p>
    <div className={styles.row}>
      {missed > 0 && <button className={primary} onClick={() => restart(true)}>Repasar errores ({missed})</button>}
      {next && <button className={missed ? ui.button : primary} onClick={() => select(next.id)}>{next.title} →</button>}
      <button className={styles.link} onClick={() => restart(false)}>Repetir diálogo</button>
    </div>
  </section>;
}

function Review({ results, lesson, practice, level, apply }: {
  results: Results; lesson: Lesson; practice: () => void; level: Level; apply: (index: number) => void;
}) {
  const audio = useSpeech(level);
  const missed = results.includes(false);
  return <div className={styles.responses}>
    <p>{missed ? "Escuchá las respuestas que te costaron e intentá decirlas sin mirar."
      : "Leé cada frase en español y decila en inglés. Abrila para comparar."}</p>
    {lesson.turns.map((turn, i) => missed && results[i] !== false ? null :
      <details key={turn.answer} className={styles.feedback}>
        <summary className="cursor-pointer">{turn.meaning}</summary>
        <p className={styles.model} lang="en">{turn.answer}</p>
        <p>{turn.note}</p>
        {audio.supported && <button className={styles.link} onClick={() => audio.speak(turn.answer)}>
          <SoundIcon active={audio.playing === turn.answer} /> Escuchar respuesta
        </button>}
        <button className={styles.link + " block"} onClick={() => apply(i)}>Probar en otra situación →</button>
      </details>)}
    {audio.failed && <p className={styles.notice}>No se pudo reproducir la voz.</p>}
    <button className={ui.button} onClick={practice}>{missed ? "Practicar errores" : "Volver a los ejercicios"}</button>
  </div>;
}

const activities = ["Escucha", "Conversación con IA", "Pronunciación", "Repaso", "Lecciones"];
const grammarByLesson: Record<string, string> = {
  hello: "be", details: "questions", family: "possessives", home: "continuous", routine: "present",
  coffee: "requests", directions: "there", plans: "prepositions", shop: "pointing", hotel: "questions",
  likes: "can", help: "requests", ...Object.fromEntries(additional.map(item => [item.id, item.topic])),
};

export default function Practice({ owner, date, review }: { owner: string; date: string; review: boolean }) {
  const [session] = useState(() => createSession(owner, date));
  useEffect(() => session.connect(), [session]);
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  const { progress, active_seconds: seconds, voice_turns: turns } = state.day;
  const [activity, setActivity] = useState(review ? 3 : 4);
  const [examOpen, setExamOpen] = useState(false);
  const [grammar, setGrammar] = useState<string>();
  const [book, setBook] = useState({ visit: 0, checkpoint: false });
  const [daily, setDaily] = useState<DailyPlan>();
  const [handsFree, setHandsFree] = useState(false);
  const preparingCall = useRef<AbortController | null>(null);
  useEffect(() => {
    const cancel = () => preparingCall.current?.abort();
    const hide = () => { if (document.hidden) cancel(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("epixodo:logout", cancel);
    return () => {
      cancel();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("epixodo:logout", cancel);
    };
  }, []);
  const [preparing, setPreparing] = useState(false);
  const [failure, setFailure] = useState("");
  const [scene, setScene] = useState<number>();
  const [personal, setPersonal] = useState<PersonalCard>();
  const log = useCalls(owner, date);
  const cards = personalCards(log.calls, date);
  const [scheduled, setScheduled] = useState<{card: Card; due: string}>();
  const due = dueCards(progress, date);
  const dueCount = due.length + cards.length;
  const voice = useRef<{ pause: () => void }>(null);
  const [override, setOverride] = useState<Level | null>(null);
  const plan = recommend(progress, log.calls);
  const level = override ?? plan.level;
  const [audioOnly, setListening] = useState<boolean | null>(null);
  const listening = audioOnly ?? level === 2;
  const [answered, setAnswered] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const lesson = lessons.find(item => item.id === progress.selected)!;
  const results = progress.results[lesson.id];
  const index = answered ?? results.indexOf(null);
  const total = Object.values(progress.results).flat();
  const mastered = total.filter(Boolean).length;
  const studied = progress.studied ?? [];
  const course = courseProgress(progress);

  const save = session.save;
  function passed(key: string) {
    const current = session.snapshot().day.progress;
    const keys = current.studied ?? [];
    if (!keys.includes(key)) save({ ...current, studied: [...keys, key] });
  }
  function openGrammar(topic = "") {
    if (preparing) return;
    session.pause();
    setGrammar(topic);
    window.scrollTo(0, 0);
  }
  async function begin(byVoice: boolean) {
    if (preparing) return;
    setPreparing(true);
    setFailure("");
    voice.current?.pause();
    session.pause();
    const controller = new AbortController();
    if (byVoice) preparingCall.current = controller;
    setHandsFree(byVoice);
    try {
      const response = await fetch("/api/english?plan=1", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Workspace-Owner": owner },
        body: JSON.stringify({ date }), signal: controller.signal,
      });
      if (!response.ok) throw new Error();
      const prepared: DailyPlan = await response.json();
      if (controller.signal.aborted) return;
      if (prepared?.date !== date || prepared.phrases?.length !== 3) throw new Error();
      const day = session.snapshot().day;
      const guide = day.progress.guided;
      session.guide(!byVoice);
      log.dismiss();
      save({ ...day.progress, selected: prepared.lesson, guided: guide?.date === date ? guide :
        { date, listening: [], phrase: 0, oral: 0, clear: 0, quiz: null } });
      setDaily(prepared);
      if (!byVoice && !document.hidden && ![1, 2].includes(stageAt(day.active_seconds))) session.start();
    } catch {
      if (!controller.signal.aborted) setFailure("No se pudo preparar el plan. Volvé a intentarlo o practicá por tu cuenta.");
    } finally { preparingCall.current = null; setPreparing(false); }
  }
  function updateResults(values: Results, answer?: boolean) {
    const updated = answer === undefined ? progress :
      introduce(addAttempt(progress, index, answer ? "right" : "miss"), index, answer, date);
    save({ ...updated, results: { ...progress.results, [lesson.id]: values } });
  }
  function advance() {
    setAnswered(null);
    heading.current?.focus();
  }
  function select(id: string) {
    setBook(current => ({ visit: current.visit + 1, checkpoint: false }));
    setPersonal(undefined);
    setScene(undefined);
    setScheduled(undefined);
    save({ ...progress, selected: id });
    advance();
  }

  function changeActivity(next: number) {
    setBook(current => ({ visit: current.visit + 1, checkpoint: false }));
    setPersonal(undefined);
    log.dismiss();
    setScene(undefined);
    setScheduled(undefined);
    setActivity(next);
    advance();
  }

  function openUnit(id: string, destination: string) {
    voice.current?.pause();
    changeActivity(destination === "listening" ? 0 : destination === "pronunciation" ? 2 : 4);
    if (id !== progress.selected) save({ ...progress, selected: id });
    setBook(current => ({ ...current, checkpoint: destination === "checkpoint" }));
    requestAnimationFrame(() => heading.current?.scrollIntoView({ block: "start" }));
  }

  function apply(lessonId: string, turn: number) {
    setPersonal(undefined);
    if (progress.selected !== lessonId) save({ ...progress, selected: lessonId });
    setScene(turn);
    setScheduled(undefined);
    setActivity(1);
    advance();
  }

  function practiceNote(card: PersonalCard, next: 1 | 2) {
    changeActivity(next);
    if (progress.selected !== card.call.lesson) save({ ...progress, selected: card.call.lesson });
    setPersonal(card);
  }

  function rate(remembered: boolean) {
    const card = due[0];
    const updated = recall(progress, card.key, date, remembered);
    session.start();
    save(updated);
    setScheduled({ card, due: updated.reviews[card.key].due });
    advance();
  }

  if (!state.ready) return <main className={ui.screen}>
    <div className={styles.frame}>
      <h1 className={ui.title}>Inglés</h1>
      <p className="my-5" role="status">{state.error || "Recuperando tu práctica…"}</p>
      {state.error && <button className={primary} onClick={session.retry}>Reintentar</button>}
    </div>
  </main>;

  const previous = state.history.filter(item => item.practice_date !== date);
  const voiceSummary = seconds >= goal && log.calls.some(call =>
    call.practice_date === date && call.summary.spokenResults !== undefined);
  const Class = handsFree ? VoiceClass : Guided;
  if (grammar !== undefined) return <GrammarBook initial={grammar} studied={studied} passed={passed}
    pending={state.pending} error={state.error} retry={session.retry}
    leave={() => { setGrammar(undefined); window.scrollTo(0, 0); }}
    open={(id, destination) => { setGrammar(undefined); openUnit(id, destination); }} />;
  if (examOpen) return <ExamScreen owner={owner} result={progress.exam} pending={state.pending} error={state.error}
    retry={session.retry} save={exam => save({ ...session.snapshot().day.progress, exam })}
    leave={id => {
      setExamOpen(false);
      if (id) openUnit(id, "lesson");
      else window.scrollTo(0, 0);
    }}/>;
  if (daily) return <Class plan={daily} owner={owner} session={session} state={state} log={log}
    leave={review => {
      session.pause();
      session.guide(false);
      setDaily(undefined);
      changeActivity(review ? 3 : 0);
    }} />;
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
            {seconds < goal && <button className={ui.button} disabled={preparing}
              onClick={state.running ? () => { voice.current?.pause(); session.pause(); } : session.start}>
              {state.running ? "Pausar" : "Práctica libre"}
            </button>}
          </div>
        </div>
      </header>
      {activity === 4 && <div inert={preparing}>
        <CoursePath course={course} open={openUnit} result={progress.exam} grammar={() => openGrammar()}
          exam={() => { session.pause(); setExamOpen(true); }} />
      </div>}
      {(!review || activity !== 3) && (seconds < goal || progress.guided?.date === date) && <section className={styles.invite}>
        <div>
          <span className={styles.speaker}>Tu plan con IA · 15 min</span>
          <h2 className={styles.title}>{seconds >= goal ? "Completaste la práctica de hoy" :
            seconds ? "Seguimos con " + stages[stageAt(seconds)].title.toLowerCase() : "Una práctica a tu medida"}</h2>
          <p className={styles.caption}>{preparing ? "Preparando tu sesión con tus resultados y repasos pendientes…" :
            "Escucha, pronunciación, conversación, repaso y evaluación. El plan se guarda para hoy."}</p>
          {failure && <p role="alert" className={styles.notice}>{failure}</p>}
        </div>
        <div className={styles.starts}>
          {seconds < goal && <button className={primary} onClick={() => begin(true)} disabled={preparing}>
            <SoundIcon active={false}/>{preparing && handsFree ? "Preparando…" : seconds ? "Retomar manos libres" : "Empezar manos libres"}
          </button>}
          {preparing && handsFree ? <button className={ui.button} onClick={() => preparingCall.current?.abort()}>Cancelar</button>
            : voiceSummary ? <button className={ui.button} onClick={() => changeActivity(3)}>Ver resumen de hoy</button>
            : <button className={ui.button} onClick={() => begin(false)} disabled={preparing}>
              {preparing ? "Preparando…" : seconds >= goal ? "Ver cierre de hoy" : seconds ? "Retomar práctica de hoy" : "Empezar práctica de hoy"}
            </button>}
        </div>
        {seconds < goal && <p className={styles.caption}>Manos libres usa el micrófono y la voz de OpenAI durante el tiempo restante. Consume saldo de la API.
          Guardamos el resumen y las correcciones en PocketBase, sin audio ni transcripción completa.</p>}
      </section>}
      <div className={styles.plan + " mb-4"}>
          <div className={ui.tabs + " " + styles.activities} role="group" aria-label="Actividad">
            {[4, 0, 1, 2, 3].map(i => <button key={i} className={ui.tab}
              aria-pressed={i === activity} onClick={() => { if (activity !== i) changeActivity(i); }}>
              {activities[i]}{i === 3 && dueCount > 0 ? " · " + dueCount : ""}
            </button>)}
          </div>
          <span className={styles.caption}>{seconds >= goal ? "✓ " : "Sugerencia · "}{phase(seconds)}</span>
        </div>
      {state.error && <div className={styles.row + " mb-4"} role="alert">
        <p className={styles.notice}>{state.error}</p><button className={ui.button} onClick={session.retry}>Reintentar</button>
      </div>}
      {state.localError && <p className={styles.notice}>No hay respaldo local. Esperá a que se confirme el guardado antes de salir.</p>}
      <div className={styles.layout} inert={preparing}>
        <article className={ui.panel + " " + styles.practice}>
          <div className={styles.row}>
            <h2 className={styles.title} ref={heading} tabIndex={-1}>{activity === 3 ? "Repaso de hoy" :
              activity === 4 ? "Lección " + (lessons.indexOf(lesson) + 1) + " · " + lesson.title : lesson.title}</h2>
            {activity === 0 && hasSpeech() && <div className={styles.mode} role="group" aria-label="Modo de escucha">
              <button aria-pressed={!listening} onClick={() => setListening(false)}>Con texto</button>
              <button aria-pressed={listening} onClick={() => setListening(true)}>Solo audio</button>
            </div>}
          </div>
          {activity === 0 && <p className={styles.caption} aria-live="polite">
            {index < 0 ? "Resultado" : "Turno " + (index + 1) + " de " + results.length}
          </p>}
          {(scene !== undefined || personal) && <button className={styles.link} onClick={() => changeActivity(3)}>← Volver al repaso</button>}
          <CallResult log={log} practice={practiceNote} review={() => changeActivity(3)} />
          {activity === 4 ? <LessonBook key={lesson.id + ":" + book.visit} checkpoint={book.checkpoint} lesson={lesson} level={level} studied={studied}
            start={session.start} select={select} listen={() => changeActivity(0)} talk={() => changeActivity(1)}
            openGrammar={() => openGrammar(grammarByLesson[lesson.id])} passed={passed} />
            : activity === 1 || activity === 2 ? <Voice key={[lesson.id, activity, scene, personal?.call.call_key, personal?.index].join("-")} ref={voice} owner={owner} lesson={lesson}
            sceneIndex={scene} level={level} initialTurn={activity === 2 ? personal ? 0 : plan.suggested : undefined}
            ended={log.ended} starting={log.dismiss} card={personal} start={session.start} spoken={session.spoken} />
            : activity === 3 ? <>
              {log.ratingMessage && <p role="status" className={styles.task}>{log.ratingMessage}</p>}
              {scheduled && <div className={styles.task}>
                <p role="status">«{scheduled.card.lesson.turns[scheduled.card.index].meaning}» vuelve el {scheduled.due.split("-").reverse().join("/")}.</p>
                <button className={styles.link} onClick={() => apply(scheduled.card.lesson.id, scheduled.card.index)}>Usarla en una charla →</button>
              </div>}
              {cards.length ? <PersonalRecall key={cards[0].call.call_key + cards[0].index} card={cards[0]}
                practice={practiceNote} log={log} start={session.start}/>
                : due.length ? <Recall key={due[0].key} card={due[0]} count={due.length} level={level}
                rate={rate} apply={() => apply(due[0].lesson.id, due[0].index)} />
                : <p className="mt-3">Estás al día. Podés practicar otra situación cuando quieras.</p>}
              <CallHistory calls={log.calls} practice={practiceNote} />
              <details className="mt-6" key={lesson.id} open={!dueCount}>
                <summary className="cursor-pointer font-semibold">Frases de «{lesson.title}»</summary>
                <Review level={level} lesson={lesson} results={results} apply={i => apply(lesson.id, i)} practice={() => {
                  if (results.includes(false)) updateResults(retry(results, true));
                  changeActivity(0);
                }} />
              </details>
            </>
            : index < 0 ? <Summary results={results} next={nextLesson(progress)} select={select}
            restart={missed => { updateResults(retry(results, missed)); advance(); }} />
            : <Conversation key={lesson.id + index} level={level} lesson={lesson} index={index} listening={listening}
              record={right => {
                session.start();
                setAnswered(index);
                updateResults(results.map((value, i) => i === index ? right : value), right);
              }}
              apply={() => apply(lesson.id, index)} advance={advance} last={!results.includes(null)} />}
        </article>
        <aside className={ui.panel + " overflow-hidden"}>
          <section className={styles.coach}>
            <label className={ui.label}>Apoyo dentro de A1
              <select className={ui.control + " px-2"} value={override ?? "auto"} onChange={event => {
                setOverride(event.target.value === "auto" ? null : Number(event.target.value) as Level);
                setListening(null);
              }}>
                <option value="auto">Automático · {levels[plan.level]}</option>
                {levels.map((label, i) => <option key={label} value={i}>{label}</option>)}
              </select>
            </label>
            <p className={styles.caption}>{goals[level]}</p>
            {log.calls.length > 0 && <details>
              <summary className="cursor-pointer">Progreso en tus llamadas</summary>
              <p className="my-2">Hasta 8 llamadas recientes. Cada área cuenta una vez por charla.</p>
              {plan.profile.map(({ skill, supported, improving }) => <p key={skill} className="mb-2">
                <strong>{labels[skill]}</strong><br/>{supported + improving
                  ? improving + " con avances · " + supported + " para reforzar" : "Sin observaciones"}
              </p>)}
              <p>Los avances incluyen los repasos que resolviste sin ayuda.</p>
            </details>}
            <details>
              <summary className="cursor-pointer">{override === null ? "¿Por qué este ritmo?" : "Apoyo manual durante esta visita"}</summary>
              <p className="mt-2">{plan.reason}</p>
              <p className="mt-1">{plan.oral ? "Pronunciación clara · " + plan.clear + " de " + plan.oral + (plan.oral === 1 ? " intento reciente." : " intentos recientes.")
                : "Todavía no hay evaluaciones de voz."}</p>
            </details>
            {plan.drill && <div className="mt-1 text-sm">
              <h3 className="font-semibold">Para practicar · {plan.drill.title}</h3>
              <p className={styles.caption}>{plan.drill.advice}</p>
              {activity !== 2 && <button className={styles.link} onClick={() => changeActivity(2)}>Practicar pronunciación →</button>}
            </div>}
          </section>
          <div className="p-5">
            <h2 className={ui.panelTitle}>{activity === 4 ? "Lecciones" : "Conversaciones"}</h2>
            {activity === 4 ? <>
              <p className={styles.caption}>{course.theory} de {lessons.length * 2} ejercicios de teoría resueltos</p>
              <progress className={styles.progress} aria-label="Ejercicios de teoría resueltos" value={course.theory} max={lessons.length * 2} />
            </> : <>
              <p className={styles.caption}>{mastered} de {total.length} respuestas correctas</p>
              <progress className={styles.progress} aria-label="Respuestas correctas" value={mastered} max={total.length} />
            </>}
          </div>
          <ol>
            {lessons.map((item, i) => {
              const scores = progress.results[item.id];
              const done = studied.filter(key => key.startsWith(item.id + "-")).length;
              const missed = scores.includes(false);
              return <li key={item.id} className={styles.lesson}>
                <button className={ui.selection} aria-current={item === lesson}
                  onClick={() => { if (item !== lesson) select(item.id); }}>
                  <span className={styles.number}>{String(i + 1).padStart(2, "0")}</span>
                  <span>{item.title}</span>
                  {activity === 4 ? <span className={done === 2 ? styles.good : styles.caption}>{done}/2</span>
                    : scores.every(Boolean) ? <span className={styles.good} aria-label="Completada">✓</span>
                    : missed && !scores.includes(null) ? <span className={styles.notice}>Repasar</span>
                    : <span className={styles.caption}>{scores.filter(Boolean).length}/{scores.length}</span>}
                </button>
              </li>;
            })}
          </ol>
          <div className={styles.storage}>
            <p>Hoy · {turns} {turns === 1 ? "turno de voz" : "turnos de voz"}</p>
            <p>{state.pending ? "Guardado pendiente" : state.day.revision ? "Guardado en PocketBase" : "Guardado automático en PocketBase"}</p>
            <details className="mt-3">
              <summary className="cursor-pointer">Rutina de 15 minutos</summary>
              <ol className="mt-2 grid gap-2">{stages.map((stage, i) =>
                <li key={stage.title}>{(stage.end - (stages[i-1]?.end ?? 0)) / 60} min · {stage.title}</li>)}</ol>
            </details>
            {previous.length > 0 && <details className="mt-3">
              <summary className="cursor-pointer">Prácticas anteriores</summary>
              {previous.map(item => <p key={item.practice_date} className="mt-2 tabular-nums">
                {item.practice_date.split("-").reverse().join("/")} · {clock(item.active_seconds)} · {item.voice_turns} de voz
              </p>)}
            </details>}
          </div>
        </aside>
      </div>
    </div>
  </main>;
}
