import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import ui from "../../components/workspace-screen.module.css";
import { lessons, type Lesson, type Turn } from "./course";
import { correct, nextLesson, retry, type Results } from "./progress";
import { hasSpeech, SoundIcon, useSpeech } from "./audio";
import { createSession } from "./session";
import { clock, goal, phase } from "./day";
import { addAttempt, goals, levels, recommend, type Level } from "./coach";
import Voice from "./voice";
import Recall from "./recall";
import { CallHistory, CallResult, PersonalRecall } from "./call-review";
import { labels, personalCards, type PersonalCard } from "./memory";
import { useCalls } from "./use-calls";
import { dueCards, introduce, recall, type Card } from "./review";
import styles from "./english.module.css";

const primary = ui.button + " " + ui.primary;

function ResponseInput({ turn, answer, level }: { turn: Turn; answer: (value: string) => void; level: Level }) {
  const [word, setWord] = useState("");
  const [hint, setHint] = useState(level === 0);
  if ("options" in turn) {
    return <fieldset className={styles.responses}>
      <legend className={ui.panelTitle}>¿Cómo responderías?</legend>
      {turn.options.map((option, index) =>
        <button className={styles.option} key={option} onClick={() => answer(option)}>
          <span aria-hidden="true">{String.fromCharCode(65 + index)}</span>
          <span lang="en">{option}</span>
        </button>
      )}
    </fieldset>;
  }

  const [before, after] = turn.answer.split(turn.gap);
  return <form className={styles.responses} onSubmit={event => {
    event.preventDefault();
    if (word.trim()) answer(word);
  }}>
    <h3 className={ui.panelTitle}>Completá la respuesta</h3>
    <p>{turn.meaning}</p>
    <label className={styles.sentence} lang="en">
      {before}
      <input className={ui.control} value={word} onChange={event => setWord(event.target.value)}
        aria-label="Palabra que falta" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={32} />
      {after}
    </label>
    <div className={styles.row}>
      <button className={primary} disabled={!word.trim()}>Comprobar</button>
      {hint ? <span role="status">Empieza con “{turn.gap[0]}” · {turn.gap.length} letras</span>
        : <button type="button" className={styles.link} onClick={() => setHint(true)}>Dame una pista</button>}
    </div>
  </form>;
}

function Conversation({ lesson, index, listening, record, advance, last, level, apply }: {
  lesson: Lesson; index: number; listening: boolean; record: (right: boolean) => void;
  advance: () => void; last: boolean; level: Level; apply: () => void;
}) {
  const turn = lesson.turns[index];
  const audio = useSpeech(level);
  const [translation, setTranslation] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [response, setResponse] = useState("");
  const show = !listening || reveal || !audio.supported || audio.failed || !!response;
  const right = correct(turn, response);

  return <>
    <div className={styles.bubble}>
      <div className={styles.row}>
        <span className={styles.speaker}>{lesson.speaker}</span>
        {audio.supported && <>
          <button className={styles.listen} onClick={() => audio.speak(turn.prompt)}>
            <SoundIcon active={audio.playing === turn.prompt} /> Escuchar
          </button>
          <button className={styles.slower} onClick={() => audio.speak(turn.prompt, true)}>Más lento</button>
        </>}
      </div>
      {show ? <p className={styles.quote} lang="en">{turn.prompt}</p>
        : <p className={styles.hiddenPrompt}>Escuchá la frase y respondé sin leer.</p>}
      {show ? <>
        <div className={styles.row}>
          <button className={styles.help} aria-expanded={translation} onClick={() => setTranslation(!translation)}>
            {translation ? "Ocultar traducción" : "Ver traducción"}
          </button>
          {listening && reveal && !response && !audio.failed &&
            <button className={styles.help} onClick={() => { setReveal(false); setTranslation(false); }}>Ocultar frase</button>}
        </div>
        {translation && <p>{turn.translation}</p>}
      </> : <button className={styles.help} onClick={() => setReveal(true)}>Mostrar frase</button>}
    </div>
    {(!audio.supported || audio.failed) && <p role="status" className={styles.notice}>
      No se pudo reproducir la voz en inglés. Podés seguir con el texto.
    </p>}
    {!response ? <ResponseInput key={level} level={level} turn={turn} answer={value => {
      setResponse(value.trim());
      record(correct(turn, value));
    }} /> :
      <section className={styles.responses}>
        <div role="status">
          <h3 className={right ? styles.good : styles.notice}>{right ? "¡Muy bien!" : "Para repasar"}</h3>
          {!right && <p className={styles.caption}>Tu respuesta fue “<span lang="en">{response}</span>”.</p>}
          <p className={styles.model} lang="en">{turn.answer}</p>
          <p className={styles.caption}>{turn.meaning}</p>
          <p className="mt-3">{turn.note}</p>
        </div>
        <div className={styles.row}>
          <button className={primary} onClick={advance}>{last ? "Ver resultado" : "Siguiente frase"} →</button>
          {audio.supported && <button className={styles.link} onClick={() => audio.speak(turn.answer)}>
            <SoundIcon active={audio.playing === turn.answer} /> Escuchar respuesta
          </button>}
          <button className={styles.link} onClick={apply}>Probar en otra situación →</button>
        </div>
      </section>}
  </>;
}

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

const activities = ["Escucha", "Conversación con IA", "Pronunciación", "Repaso"];

export default function Practice({ owner, date, review }: { owner: string; date: string; review: boolean }) {
  const [session] = useState(() => createSession(owner, date));
  useEffect(() => session.connect(), [session]);
  const state = useSyncExternalStore(session.subscribe, session.snapshot);
  const { progress, active_seconds: seconds, voice_turns: turns } = state.day;
  const [activity, setActivity] = useState(review ? 3 : 0);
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

  const save = session.save;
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
    setPersonal(undefined);
    setScene(undefined);
    setScheduled(undefined);
    save({ ...progress, selected: id });
    advance();
  }

  function changeActivity(next: number) {
    setPersonal(undefined);
    log.dismiss();
    setScene(undefined);
    setScheduled(undefined);
    setActivity(next);
    advance();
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
            {seconds < goal && <button className={state.running ? ui.button : primary}
              onClick={state.running ? () => { voice.current?.pause(); session.pause(); } : session.start}>
              {state.running ? "Pausar" : seconds ? "Continuar" : "Empezar"}
            </button>}
          </div>
        </div>
        <div className={styles.plan}>
          <div className={ui.tabs + " " + styles.activities} role="group" aria-label="Actividad">
            {activities.map((label, i) => <button key={label} className={ui.tab}
              aria-pressed={i === activity} onClick={() => { if (activity !== i) changeActivity(i); }}>
              {label}{i === 3 && dueCount > 0 ? " · " + dueCount : ""}
            </button>)}
          </div>
          <span className={styles.caption} role="status">{seconds >= goal ? "✓ " : "Sugerencia · "}{phase(seconds)}</span>
        </div>
      </header>
      {state.error && <div className={styles.row + " mb-4"} role="alert">
        <p className={styles.notice}>{state.error}</p><button className={ui.button} onClick={session.retry}>Reintentar</button>
      </div>}
      {state.localError && <p className={styles.notice}>No hay respaldo local. Esperá a que se confirme el guardado antes de salir.</p>}
      <div className={styles.layout}>
        <article className={ui.panel + " " + styles.practice}>
          <div className={styles.row}>
            <h2 className={styles.title} ref={heading} tabIndex={-1}>{activity === 3 ? "Repaso de hoy" : lesson.title}</h2>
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
          {activity === 1 || activity === 2 ? <Voice key={[lesson.id, activity, scene, personal?.call.call_key, personal?.index].join("-")} ref={voice} owner={owner} lesson={lesson}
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
            <label className={ui.label}>Dificultad
              <select className={ui.control + " px-2"} value={override ?? "auto"} onChange={event => {
                setOverride(event.target.value === "auto" ? null : Number(event.target.value) as Level);
                setListening(null);
              }}>
                <option value="auto">Automática · {levels[plan.level]}</option>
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
              <summary className="cursor-pointer">{override === null ? "¿Por qué este nivel?" : "Nivel manual durante esta visita"}</summary>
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
            <h2 className={ui.panelTitle}>Conversaciones</h2>
            <p className={styles.caption}>{mastered} de {total.length} respuestas correctas</p>
            <progress className={styles.progress} aria-label="Respuestas correctas" value={mastered} max={total.length} />
          </div>
          <ol>
            {lessons.map((item, i) => {
              const scores = progress.results[item.id];
              const missed = scores.includes(false);
              return <li key={item.id} className={styles.lesson}>
                <button className={ui.selection} aria-current={item === lesson}
                  onClick={() => { if (item !== lesson) select(item.id); }}>
                  <span className={styles.number}>{String(i + 1).padStart(2, "0")}</span>
                  <span>{item.title}</span>
                  {scores.every(Boolean) ? <span className={styles.good} aria-label="Completada">✓</span>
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
              <ol className="mt-2 grid gap-2">
                <li>3 min · Escuchá un diálogo y respondé sin mirar la traducción.</li>
                <li>9 min · Hablá con la IA sobre esa misma situación.</li>
                <li>3 min · Usá Pronunciación y Repaso para repetir las frases que te costaron.</li>
              </ol>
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
