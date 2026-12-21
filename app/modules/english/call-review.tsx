import { useEffect, useRef, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { SoundIcon, useSpeech } from "./audio";
import { lessons } from "./course";
import { labels, type Call, type PersonalCard } from "./memory";
import type { CallLog } from "./use-calls";
import { stages } from "./day";
import styles from "./english.module.css";

type PracticeNote = (card: PersonalCard, activity: 1 | 2) => void;
const displayDate = (date: string) => date.split("-").reverse().join("/");

function Correction({ card, practice }: { card: PersonalCard; practice: PracticeNote }) {
  const { note } = card;
  const audio = useSpeech();
  return <div className={styles.assessment}>
    <p className={styles.caption}>Tu frase según los subtítulos</p>
    <p lang="en">{note.original}</p>
    <p className={styles.caption}>Modelo para practicar</p>
    <p className={styles.fragment} lang="en">{note.target}</p>
    <p>{note.tip}</p>
    <div className={styles.row}>
      {audio.supported && <button className={styles.link} onClick={() => audio.speak(note.target, true)}>
        <SoundIcon active={audio.playing === note.target} /> Escuchar despacio
      </button>}
      <button className={styles.link} onClick={() => practice(card, 2)}>Practicar pronunciación</button>
      <button className={styles.link} onClick={() => practice(card, 1)}>Usar en otra charla →</button>
    </div>
    {audio.failed && <p className={styles.notice}>No se pudo reproducir la voz.</p>}
  </div>;
}

function Recap({ call, practice }: { call: Call; practice: PracticeNote }) {
  const { strength, next, notes } = call.summary;
  return <div className={styles.recap}>
    {strength && <p><strong className={styles.good}>Lo que te salió bien</strong><br/>{strength}</p>}
      {!!call.summary.spokenResults?.length && <div>
        <strong>Clase manos libres</strong>
        {call.summary.spokenResults.map(item => <p key={item.stage}>
          {stages[item.stage].title} · {item.passed ? "Logrado" : "Para reforzar"}
        </p>)}
      </div>}
    <p className="font-semibold">{notes.length ? "Para mejorar" : "No se identificaron correcciones explícitas."}</p>
    {notes.map((note, index) => <details key={index}>
      <summary className="cursor-pointer">
        <span className={styles.caption}>{labels[note.skill]} · </span><span lang="en">{note.target}</span>
      </summary>
      <Correction card={{ call, index, note }} practice={practice} />
      <p className={styles.caption}>Repaso · {displayDate(note.due)}</p>
    </details>)}
    <p><strong>Próxima práctica</strong><br/>{next}</p>
  </div>;
}

export function CallResult({ log, practice, review }: { log: CallLog; practice: PracticeNote; review: () => void }) {
  const summary = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!document.hidden) summary.current?.scrollIntoView({ block: "nearest" });
  }, [log.latest?.call_key]);
  return <>
    {log.loadFailed && <p className={styles.notice} role="alert">No se pudo cargar el historial.{" "}
      <button className={styles.link} onClick={() => log.load()}>Reintentar</button></p>}
    {log.pending > 0 && <p className={styles.task} role="status">Preparando y guardando el resumen de tu llamada…</p>}
    {log.failed.map(item => <div key={item.call_key} role="alert" className={styles.task}>
      <p>No se confirmó el resumen en PocketBase. Reintentá antes de salir de Inglés.</p>
      <button className={styles.link} onClick={() => log.save(item)}>Reintentar resumen</button>
    </div>)}
    {log.message && <p role="status" className={styles.task}>{log.message}</p>}
    {log.latest && <section ref={summary} className={styles.task + " scroll-mt-24"}>
      <div className={styles.row}>
        <h3 className={ui.panelTitle}>Resumen de la llamada</h3>
        <button className={styles.link} onClick={log.dismiss}>Cerrar resumen</button>
      </div>
      <p className={styles.caption} role="status">Guardado en PocketBase · {displayDate(log.latest.practice_date)}</p>
      <Recap call={log.latest} practice={practice} />
      {!!log.latest.summary.notes.length && <button className={ui.button} onClick={review}>Repasar correcciones</button>}
    </section>}
  </>;
}

export function CallHistory({ calls, practice }: { calls: Call[]; practice: PracticeNote }) {
  const [limit, setLimit] = useState(8);
  if (!calls.length) return null;
  return <section className={styles.recap}>
    <h3 className={ui.panelTitle}>Historial de llamadas</h3>
    <p className={styles.caption}>Las frases originales provienen de subtítulos aproximados. La voz puede sonar distinta aunque el texto coincida.</p>
    {calls.slice(0, limit).map(call => <details key={call.call_key}>
      <summary className="cursor-pointer">
        {displayDate(call.practice_date)} · {lessons.find(lesson => lesson.id === call.lesson)?.title}
        <span className={styles.caption}> · {call.summary.notes.length} {call.summary.notes.length === 1 ? "corrección" : "correcciones"}</span>
      </summary>
      <Recap call={call} practice={practice} />
    </details>)}
    {calls.length > limit && <button className={styles.link} onClick={() => setLimit(value => value + 8)}>Ver más llamadas</button>}
  </section>;
}

export function PersonalRecall({ card, practice, log, start }: {
  card: PersonalCard; practice: PracticeNote; log: CallLog; start: () => void;
}) {
  const [shown, setShown] = useState(false);
  const { note } = card;
  return <section className={styles.responses}>
    <p className={styles.speaker}>De tu llamada · {labels[note.skill]}</p>
    <div className={styles.cue}>
      <p className={styles.caption}>¿Cómo lo dirías en inglés?</p>
      <p className={styles.quote}>{note.meaning}</p>
    </div>
    {shown ? <>
      <Correction card={card} practice={practice}/>
      <div className={styles.row}>
        <button disabled={log.rating} className={ui.button} onClick={() => log.rate(card, false)}>Necesité ayuda</button>
        <button disabled={log.rating} className={ui.button + " " + ui.primary} onClick={() => log.rate(card, true)}>Me salió sin ayuda</button>
      </div>
    </> : <button className={ui.button + " " + ui.primary} onClick={() => { start(); setShown(true); }}>Ver corrección</button>}
  </section>;
}
