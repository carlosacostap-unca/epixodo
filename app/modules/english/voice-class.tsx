import { useEffect, useEffectEvent, useRef, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import { clock, goal, stageAt, stages } from "./day";
import { spokenPrompt, wrapUp } from "./hands-free";
import { lessons } from "./course";
import { hasSpeech } from "./audio";
import { openLive, type ChangeCorrection } from "./live";
import { corrections, correctionModes, defaultCorrection, type CorrectionMode } from "./correction";
import type { DailyPlan } from "./daily";
import type { createSession } from "./session";
import type { CallLog } from "./use-calls";
import type { TranscriptLine } from "./memory";
import styles from "./english.module.css";

type Session = ReturnType<typeof createSession>;

function readPrompt(spanish: string, english: string) {
  if (!hasSpeech()) return;
  const synth = window.speechSynthesis;
  const parts = [spanish, english].filter(Boolean).map((text, i) => {
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = i ? "en-US" : "es-AR";
    speech.rate = i ? 0.82 : 1;
    return speech;
  });
  let reading = true;
  parts[parts.length - 1].onend = () => { reading = false; };
  const stop = () => { if (reading) synth.cancel(); reading = false; };
  try {
    for (const part of parts) synth.speak(part);
    return stop;
  } catch { stop(); }
}

export default function VoiceClass({ owner, plan, session, state, log, leave }: {
  owner: string; plan: DailyPlan; session: Session; state: ReturnType<Session["snapshot"]>;
  log: CallLog; leave: (review: boolean) => void;
}) {
  const [connection, setConnection] = useState(0);
  const [status, setStatus] = useState<"connecting" | "live" | "paused">("connecting");
  const [notice, setNotice] = useState("");
  const [correction, setCorrection] = useState<CorrectionMode>(defaultCorrection);
  const [pending, setPending] = useState(false);
  const [captions, setCaptions] = useState({ teacher: "", student: "" });
  const stop = useRef<(message: string) => void>(() => {});
  const change = useRef<ChangeCorrection | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const seconds = state.day.active_seconds;
  const index = stageAt(seconds);
  const stage = stages[index];
  const complete = seconds >= goal;
  const active = status === "live";
  const finishCall = useEffectEvent((lines: TranscriptLine[]) => log.ended(plan.lesson, lines));
  const selected = useEffectEvent(() => correction);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    let wake: WakeLockSentinel | undefined;
    const finish = (message: string) => {
      if (signal.aborted) return;
      controller.abort();
      session.pause();
      change.current = null;
      setPending(false);
      setNotice(message);
      setStatus("paused");
    };
    stop.current = finish;
    const pause = () => finish("Clase en pausa. El micrófono está apagado.");
    const hide = () => { if (document.hidden) pause(); };
    window.addEventListener("pagehide", pause);
    window.addEventListener("epixodo:logout", pause);
    document.addEventListener("visibilitychange", hide);
    const seconds = () => session.snapshot().day.active_seconds;
    const start = window.setTimeout(() => {
      if (document.hidden || seconds() >= goal) return pause();
      heading.current?.focus();
      void openLive({
        owner, planDate: plan.date, lesson: plan.lesson, level: plan.level, correction: selected(),
        handsFree: {
          elapsed: seconds(), seconds, subscribe: session.subscribe,
          fallback: now => {
            const lesson = lessons.find(item => item.id === plan.lesson);
            if (!lesson) return;
            const prompt = spokenPrompt(now, lesson, plan);
            setCaptions(previous => ({ ...previous, teacher: prompt.join(" ").trim() }));
            return readPrompt(...prompt);
          },
        },
        signal, finish, ended: lines => finishCall(lines),
        spoken: () => session.spoken(),
        caption: (speaker, text) => setCaptions(previous => ({ ...previous, [speaker]: text })),
        ready: update => {
          if (document.hidden) return pause();
          change.current = update;
          session.start();
          if (!session.snapshot().running) return pause();
          setStatus("live");
          if (navigator.wakeLock) void navigator.wakeLock.request("screen").then(lock => {
            if (signal.aborted) void lock.release();
            else wake = lock;
          }).catch(() => {});
        },
      }).catch(() => finish("No se pudo conectar la clase. Probá de nuevo o usá la guía en pantalla."));
    }, 0);
    signal.addEventListener("abort", () => {
      window.clearTimeout(start);
      if (wake) void wake.release().catch(() => {});
    }, { once: true });
    return () => {
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("epixodo:logout", pause);
      document.removeEventListener("visibilitychange", hide);
      controller.abort();
      session.pause();
    };
  }, [connection, owner, plan, session]);

  async function choose(mode: CorrectionMode) {
    const update = change.current;
    if (!update || pending || mode === correction) return;
    setPending(true);
    const ok = await update(mode);
    if (update !== change.current) return;
    if (ok) setCorrection(mode);
    setNotice(ok ? "" : "No se confirmó el cambio de corrección.");
    setPending(false);
  }

  function resume() {
    log.dismiss();
    setCaptions({ teacher: "", student: "" });
    setNotice("");
    setStatus("connecting");
    setConnection(n => n + 1);
  }

  const latest = log.latest;
  return <main className={ui.screen + " " + styles.screen}>
    <div className={styles.frame}>
      <header className={ui.header}>
        <div className={ui.heading}>
          <h1 className={ui.title} tabIndex={-1} ref={heading}>Inglés · Manos libres</h1>
          <div className={styles.timer}>
            <div>
              <p className="font-semibold tabular-nums">Hoy · {clock(seconds)} / 15:00</p>
              <progress className={styles.progress} aria-label="Tiempo de práctica" value={seconds} max={goal}/>
            </div>
            {!complete && (status === "paused"
              ? <button className={ui.button + " " + ui.primary} onClick={resume}>Retomar por voz</button>
              : <button className={ui.button + " " + ui.danger} onClick={() => stop.current("Micrófono apagado.")}>
                {active ? "Pausar clase" : "Cancelar conexión"}</button>)}
          </div>
        </div>
      </header>
      <div className={styles.layout}>
        <article className={ui.panel + " " + styles.practice}>
          <div className={styles.row}>
            <span className={styles.speaker}>{active ? "En vivo · Micrófono activo" : status === "connecting" ? "Conectando…" : "Micrófono apagado"}</span>
            {stage && <span className={styles.countdown}>{clock(stage.end - seconds)}</span>}
          </div>
          <h2 className={styles.title + " my-3"} role="status">{complete ? "Completaste los 15 minutos" :
            seconds >= wrapUp ? "Devolución final" : "Paso " + (index + 1) + " · " + stage.title}</h2>
          {notice && !complete && <p className={styles.notice} role="status">{notice}</p>}
          {!complete && <>
            <div className={styles.bubble}>
              <p className={styles.speaker}>Docente · Voz generada por IA</p>
              <p className={styles.quote}>{captions.teacher || (active ? "Tu clase está por comenzar…" : plan.goal)}</p>
            </div>
            {captions.student && <p className={styles.feedback}><span className={styles.caption}>Vos · </span>{captions.student}</p>}
            <p className={styles.caption + " my-4"}>Respondé en voz alta. Podés decir «repetí», «más despacio» o «no entendí». Mantené esta pestaña visible.</p>
            {active && <fieldset className={styles.correction} disabled={pending}>
              <legend>Corrección en vivo</legend>
              <div className={styles.mode}>
                {correctionModes.map(mode => <button key={mode} aria-pressed={mode === correction}
                  onClick={() => choose(mode)}>{corrections[mode].label}</button>)}
              </div>
              <p className={styles.caption}>{pending ? "Cambiando…" : corrections[correction].description}</p>
            </fieldset>}
          </>}
          {log.pending > 0 && <p className={styles.task} role="status">Preparando y guardando el resumen…</p>}
          {log.message && <p className={styles.task}>{log.message}</p>}
          {log.failed.map(item => <button className={styles.link} key={item.call_key} onClick={() => log.save(item)}>Reintentar resumen pendiente</button>)}
          {latest && !active && <section className={styles.recap}>
            <h3 className={ui.panelTitle}>Resumen guardado en PocketBase</h3>
            {latest.summary.strength && <p>{latest.summary.strength}</p>}
            {latest.summary.spokenResults?.map(item => <p key={item.stage}>
              {stages[item.stage].title} · {item.passed ? "Logrado" : "Para reforzar"}
            </p>)}
            <p>{latest.summary.notes.length} correcciones para repasar</p>
            <p><strong>Para mañana</strong><br/>{latest.summary.next}</p>
          </section>}
          <div className={styles.row + " mt-4"}>
            <button className={styles.link} onClick={() => { stop.current(""); leave(false); }}>Volver a Inglés</button>
            {status === "paused" && <button className={styles.link} onClick={() => leave(true)}>Historial y repaso</button>}
          </div>
          {state.error && <p role="alert" className={styles.notice}>{state.error} <button onClick={session.retry}>Reintentar</button></p>}
        </article>
        <aside className={ui.panel + " overflow-hidden"}>
          <div className={styles.coach}>
            <span className={styles.speaker}>Objetivo de hoy</span>
            <h2 className={ui.panelTitle}>{plan.goal}</h2>
            <p className={styles.caption}>{plan.reason}</p>
            {!plan.ai && <p className={styles.notice}>Usamos el plan del curso adaptado a tu progreso.</p>}
          </div>
          <ol className={styles.steps}>{stages.map((step, i) =>
            <li key={step.title} aria-current={i === index ? "step" : undefined}>
              <span>{i < index ? "✓" : i+1}</span>{step.title}
              <small>{(step.end - (stages[i-1]?.end ?? 0)) / 60} min</small>
            </li>)}</ol>
          <p className={styles.storage}>{state.pending ? "Guardado pendiente" : "Progreso diario guardado"}</p>
        </aside>
      </div>
    </div>
  </main>;
}
