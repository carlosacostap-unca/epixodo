import { useEffect, useRef, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { useSpeech } from "./audio";
import { examAreas, examReport, papers, speakingCriteria, validExam, writingCriteria, type ExamResult } from "./exam";
import ExamRecording from "./exam-recording";
import styles from "./english.module.css";

const primary = ui.button + " " + ui.primary;

function Report({ result, review }: { result: ExamResult; review: (lesson: string) => void }) {
  const { scores, passed, review: targets, right, total } = examReport(result);
  const paper = papers[result.paper];
  return <section className={styles.examBody}>
    <p className={styles.caption}>Último intento · {new Date(result.at).toLocaleDateString("es-AR")}</p>
    <h2 className={styles.title} role="status">{total}/100 · {passed ? "A1 aprobado" : "A1 para reforzar"}</h2>
    <p>{passed ? "Alcanzaste la meta del curso. Podés explorar los objetivos de A2." :
      total >= 70 ? "Alcanzaste el puntaje global. Todavía hay áreas por debajo de 10 puntos." :
      "Repasá los temas indicados y volvé a intentarlo cuando quieras."}</p>
    <ol className={styles.scores}>
      {scores.map((score, i) => <li key={i}>
        <span>{examAreas[i]}</span>
        <progress aria-label={examAreas[i]} value={score} max={20} className={styles.progress}/>
        <strong className={score < 10 ? styles.notice : styles.good}>{score}/20</strong>
      </li>)}
    </ol>
    <details className={styles.outline}>
      <summary>Revisar las 12 respuestas · {right.filter(Boolean).length} correctas</summary>
      {paper.questions.map((q,i) => <section key={i}>
        <h3 className={right[i] ? styles.good : styles.notice}>{i+1}. {right[i] ? "Correcta" : "Para repasar"}</h3>
        {q.source && <p lang="en" className={styles.model}>{q.source}</p>}
        <p>{q.prompt}</p>
        <p>Elegiste «{q.options[result.answers[i]]}».</p>
        {!right[i] && <p>Respuesta correcta · {q.options[q.correct]}</p>}
        <p className={styles.caption}>{q.explanation}</p>
      </section>)}
    </details>
    {[writingCriteria, speakingCriteria].map((criteria, section) => <section key={section} className={styles.feedback}>
      <h3 className={ui.panelTitle}>{examAreas[section+3]}</h3>
      <p>{section ? paper.speaking : paper.writing}</p>
      <ul className="my-3">{criteria.map((label, i) =>
        <li key={label}>{(section ? result.speaking : result.writing)[i] ? "✓ " : "Por reforzar · "}{label}</li>)}</ul>
      <p>{result.tips[section]}</p>
    </section>)}
    {!!targets.length && <section>
      <h3 className={ui.panelTitle}>Lecciones para repasar</h3>
      <div className={styles.row}>{targets.map(lesson =>
        <button className={styles.link} key={lesson.id} onClick={() => review(lesson.id)}>{lesson.title} →</button>)}</div>
    </section>}
  </section>;
}

export default function ExamScreen({ owner, result, save, leave, pending, error, retry }: {
  owner: string; result?: ExamResult; save: (result: ExamResult) => void; leave: (id?: string) => void;
  pending: boolean; error: string; retry: () => void;
}) {
  const [step, setStep] = useState(-1);
  const [paperIndex, setPaperIndex] = useState(0);
  const paper = papers[paperIndex];
  const [answers, setAnswers] = useState<number[]>([]);
  const [heard, setHeard] = useState<number[]>([]);
  const [message, setMessage] = useState("");
  const [audio, setAudio] = useState<Blob>();
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failure, setFailure] = useState("");
  const [confirm, setConfirm] = useState(false);
  const voice = useSpeech(0);
  const request = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const section = step < 12 ? Math.floor(step / 4) : step - 9;
  const question = paper.questions[step];
  const ready = step < 12 ? answers[step] !== undefined : step === 12 ? !!message.trim() : !!audio;
  useEffect(() => {
    const cancel = () => request.current?.abort();
    window.addEventListener("epixodo:logout", cancel);
    return () => { cancel(); window.removeEventListener("epixodo:logout", cancel); };
  }, []);
  useEffect(() => {
    heading.current?.focus();
    window.scrollTo(0,0);
  }, [step]);

  function move(next: number) {
    voice.stop();
    setConfirm(false);
    setFailure("");
    setStep(next);
  }

  async function submit() {
    if (!audio || busy || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setWaiting(true);
    setFailure("");
    try {
      const form = new FormData();
      form.set("paper", String(paperIndex));
      form.set("answers", JSON.stringify(answers));
      form.set("message", message);
      form.set("audio", audio, "oral");
      const response = await fetch("/api/english?exam=1", {
        method: "POST", headers: { "X-Workspace-Owner": owner }, body: form, signal: controller.signal,
      });
      const grade = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !validExam(grade)) {
        if (response.status === 422) setAudio(undefined);
        setFailure(grade?.error || "No se pudo corregir. Volvé a intentarlo.");
        return;
      }
      save(grade);
      setAudio(undefined);
      setMessage("");
      move(-1);
    } catch {
      if (!controller.signal.aborted) setFailure("Falló la conexión. Tus respuestas siguen acá. Volvé a enviar el examen.");
    } finally {
      request.current = null;
      setWaiting(false);
    }
  }

  return <main className={ui.screen + " " + styles.screen}>
    <div className={styles.examFrame}>
      <header className={styles.row}>
        <h1 className={styles.title} tabIndex={-1} ref={heading}>Examen integral A1</h1>
        <button className={styles.link} disabled={waiting || busy} onClick={() => {
          if (step < 0) leave();
          else { voice.stop(); setConfirm(true); }
        }}>Volver a Inglés</button>
      </header>
      {confirm && <div className={styles.ruleNote} role="alert">
        <p>Al salir se descartan las respuestas de este intento.</p>
        <div className={styles.row}>
          <button className={styles.link} onClick={() => setConfirm(false)}>Seguir con el examen</button>
          <button className={ui.button} onClick={() => leave()}>Descartar y salir</button>
        </div>
      </div>}
      {error ? <p role="alert" className={styles.notice}>{error} <button onClick={retry}>Reintentar guardado</button></p>
        : pending ? <p role="status">Guardando progreso…</p> : result && <p className={styles.caption}>Último resultado guardado en PocketBase</p>}
      {step < 0 ? <>
        {result && <Report result={result} review={leave}/>}
        <section className={styles.examBody}>
          <h2 className={ui.panelTitle}>{result ? "Otro intento" : "Cinco áreas · 100 puntos"}</h2>
          <p>Cuatro preguntas de escucha, cuatro de lectura y cuatro de gramática y vocabulario. Después vas a escribir un mensaje y grabar una respuesta oral de hasta 30 segundos.</p>
          <p>Cada área vale 20 puntos. Para aprobar necesitás 70 en total y al menos 10 en cada área. Es una evaluación orientativa del curso, sin certificación oficial.</p>
          <p>Podés intentarlo ahora, aunque te falten lecciones. El examen no consume los 15 minutos diarios.</p>
          <p className={styles.caption}>Necesitás sonido y micrófono. Al enviar, OpenAI corrige el mensaje y el audio con saldo de la API. Usá datos inventados. Epixodo guarda el último resultado, las opciones y los consejos, sin el mensaje ni el audio. No recargues durante el intento.</p>
          {voice.supported ? <button className={primary} onClick={() => {
            setPaperIndex(result?.paper === 0 ? 1 : 0);
            setHeard([]);
            setAnswers([]);
            move(0);
          }}>{result ? "Repetir con otra versión" : "Empezar examen"}</button>
            : <p className={styles.notice}>Necesitás un navegador con síntesis de voz para la sección de escucha.</p>}
        </section>
      </> : <section className={styles.examBody} inert={confirm}>
        <div className={styles.row}>
          <span className={styles.speaker}>Área {section+1} de 5</span>
          <span className={styles.caption}>Actividad {step+1} de 14</span>
        </div>
        <progress className={styles.progress} value={step+1} max={14} aria-label="Actividad actual"/>
        <h2 className={ui.panelTitle} aria-live="polite">{examAreas[section]}</h2>
        {question ? <>
          {section === 0 && <>
            <button className={ui.button} disabled={!!voice.playing} onClick={() => voice.speak(question.source, false,
              () => setHeard(current => current.includes(step) ? current : [...current,step]))}>
              {!!voice.playing ? "Reproduciendo…" : heard.includes(step) ? "Volver a escuchar" : "Escuchar audio"}
            </button>
            {voice.failed && <p role="alert" className={styles.notice}>No se pudo reproducir. Revisá la voz en inglés del navegador y reintentá.</p>}
          </>}
          {section === 1 && <p lang="en" className={styles.ruleNote}>{question.source}</p>}
          <fieldset className={styles.responses} disabled={section === 0 && !heard.includes(step)} key={step}>
            <legend className={ui.panelTitle}>{question.prompt}</legend>
            {question.options.map((option, index) => <button key={option} className={styles.option}
              aria-pressed={answers[step] === index} onClick={() => {
                const next = [...answers];
                next[step] = index;
                setAnswers(next);
              }}><span>{String.fromCharCode(65+index)}</span><span>{option}</span></button>)}
          </fieldset>
        </> : step === 12 ? <>
          <label>{paper.writing}
            <textarea lang="en" className={ui.control} rows={5} maxLength={600} placeholder="Escribí tu mensaje en inglés"
              spellCheck={false} value={message} onChange={event => setMessage(event.target.value)}/>
          </label>
          <p className={styles.caption}>Usá frases cortas en inglés. Se evalúan día y hora, lugar, pregunta y claridad.</p>
        </> : <>
          <p>{paper.speaking}</p>
          <p className={styles.caption}>Respondé en inglés. Se evalúan la presentación, la actividad y su horario, la pregunta y si se entiende lo que decís.</p>
          <ExamRecording audio={audio} save={setAudio} busy={busy} change={setBusy} waiting={waiting}/>
          <p className={styles.caption}>Al enviar se comparten la grabación y tu mensaje con OpenAI para la corrección.</p>
        </>}
        {failure && <p role="alert" className={styles.notice}>{failure}</p>}
        <div className={styles.row}>
          {step > 0 && <button className={styles.link} disabled={busy || waiting} onClick={() => move(step-1)}>← Anterior</button>}
          <button className={primary} disabled={!ready || waiting || busy} onClick={() => step === 13 ? submit() : move(step+1)}>
            {waiting ? "Corrigiendo…" : step === 13 ? "Enviar examen" : "Siguiente →"}
          </button>
        </div>
      </section>}
    </div>
  </main>;
}
