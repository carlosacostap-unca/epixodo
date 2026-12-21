import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import ui from "../../components/workspace-screen.module.css";
import { SoundIcon, useSpeech } from "./audio";
import { focus, type Assessment, type Level } from "./coach";
import type { Lesson } from "./course";
import type { Exchange } from "./tutor";
import { openLive, type ChangeCorrection } from "./live";
import { correctionModes, corrections, defaultCorrection, type CorrectionMode } from "./correction";
import { sceneFor } from "./scenes";
import styles from "./english.module.css";
import type { PersonalCard, TranscriptLine } from "./memory";
import type { DailyPlan } from "./daily";

type Status = "idle" | "opening" | "recording" | "waiting" | "connecting" | "live";

export default function Voice({ owner, lesson, start, spoken, ref, level, initialTurn, sceneIndex, card, ended, starting, daily, onPhrase, onHold }: {
  owner: string; lesson: Lesson; start: () => void; spoken: (assessment?: Assessment, turn?: number) => void;
  level: Level; initialTurn?: number; sceneIndex?: number;
  ref: Ref<{ pause: () => void }>;
  card?: PersonalCard; ended: (lesson: string, lines: TranscriptLine[]) => void; starting: () => void;
  daily?: DailyPlan; onPhrase?: (index: number) => void; onHold?: (stage: number | null) => void;
}) {
  const [history, setHistory] = useState<Exchange[]>([]);
  const [text, setText] = useState("");
  const [translation, setTranslation] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [seconds, setSeconds] = useState(0);
  const current = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const audio = useSpeech(level);
  const [evaluate, setEvaluate] = useState(true);
  const [turn, setTurn] = useState(initialTurn);
  const [attempts, setAttempts] = useState<Assessment[]>([]);
  const priorTake = useRef<Blob | null>(null);
  const [compare, setCompare] = useState(false);
  const [liveMode, setLiveMode] = useState(!!daily && initialTurn === undefined);
  const [correction, setCorrection] = useState<CorrectionMode>(defaultCorrection);
  const [pending, setPending] = useState<CorrectionMode | null>(null);
  const change = useRef<ChangeCorrection | null>(null);
  const [captions, setCaptions] = useState({ student: "", teacher: "" });
  const [notice, setNotice] = useState("");
  const selection = card && { call_key: card.call.call_key, index: card.index };
  const scene = turn !== undefined ? undefined : daily?.scene ?? card?.note.scene ?? (sceneIndex === undefined ? undefined : sceneFor(lesson, sceneIndex));
  const phrases = daily?.phrases ?? lesson.turns;
  const drill = turn === undefined ? undefined : card ? { answer: card.note.target, meaning: card.note.meaning } : phrases[turn];
  const last = history.at(-1);
  const prompt = drill?.answer ?? last?.english ?? scene?.prompt ?? lesson.turns[0].prompt;
  const assessment = drill ? attempts.at(-1) : last?.assessment;
  const previous = attempts.slice(0,-1).findLast(item => item.outcome !== "uncertain");
  const busy = status !== "idle";
  useEffect(() => {
    const hold = status === "recording" || status === "waiting" || status === "opening";
    onHold?.(hold ? turn === undefined ? 2 : 1 : null);
    return () => onHold?.(null);
  }, [onHold, status, turn]);

  function selectTurn(index: number) {
    audio.stop();
    priorTake.current = null;
    setCompare(false);
    setTurn(index);
    onPhrase?.(index);
    setAttempts([]);
    setTranslation(false);
    setError("");
  }

  useImperativeHandle(ref, () => ({
    pause() {
      current.current?.abort();
      audio.stop();
      setStatus("idle");
    },
  }));

  async function chooseCorrection(mode: CorrectionMode) {
    if (mode === correction || status === "connecting" || (status === "live" && pending)) return;
    setError("");
    if (status === "idle") return setCorrection(mode);
    const controller = current.current;
    if (!controller || !change.current) return;
    setPending(mode);
    const accepted = await change.current(mode);
    if (controller.signal.aborted) return;
    setPending(null);
    if (accepted) setCorrection(mode);
    else setError("No se pudo confirmar el cambio. Volvé a elegir el modo o reiniciá la llamada.");
  }

  function call() {
    if (busy) return;
    starting();
    audio.stop();
    setPending(null);
    setError("");
    setNotice("");
    setCaptions({ student: "", teacher: "" });
    setStatus("connecting");
    const controller = new AbortController();
    current.current = controller;
    function finish(message: string) {
      if (controller.signal.aborted) return;
      controller.abort();
      setStatus("idle");
      setNotice(message);
    }
    void openLive({
      owner, lesson: lesson.id, level, correction, selection, scene: sceneIndex, signal: controller.signal, planDate: daily?.date,
      ended: lines => ended(lesson.id, lines),
      ready: update => { change.current = update; start(); setStatus("live"); },
      spoken: () => spoken(),
      caption: (speaker, line) => setCaptions(previous => ({ ...previous, [speaker]: line })),
      finish,
    }).catch(() => finish("No se pudo iniciar la llamada. Podés seguir por turnos."));
  }

  useEffect(() => {
    function cancel() {
      current.current?.abort();
      setStatus("idle");
    }
    const hide = () => { if (document.hidden) cancel(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", cancel);
    window.addEventListener("epixodo:logout", cancel);
    return () => {
      current.current?.abort();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("epixodo:logout", cancel);
    };
  }, []);

  async function send(input: string | Blob, controller: AbortController) {
    if (controller.signal.aborted) return;
    start();
    current.current = controller;
    audio.stop();
    setStatus("waiting");
    setError("");
    const form = new FormData();
    form.set("lesson", lesson.id);
    form.set("level", String(level));
    if (daily) form.set("planDate", daily.date);
    if (selection) form.set("selection", JSON.stringify(selection));
    if (sceneIndex !== undefined) form.set("scene", String(sceneIndex));
    if (turn !== undefined && compare && priorTake.current) form.set("previous", priorTake.current, "previous");
    if (turn !== undefined) form.set("turn", String(turn));
    else if (evaluate && typeof input !== "string") form.set("evaluate", "true");
    form.set("history", JSON.stringify(history.slice(-6).map(({ student, english }) => ({ student, english }))));
    if (typeof input === "string") form.set("text", input);
    else form.set("audio", input, "practice");
    try {
      const response = await fetch("/api/english", {
        method: "POST", headers: { "X-Workspace-Owner": owner }, body: form, signal: controller.signal,
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        if (result.student) setText(result.student);
        setError(result.error || "No se pudo procesar la frase.");
        return;
      }
      if (turn !== undefined) {
        setAttempts([...attempts, result.assessment]);
        if (result.assessment.outcome !== "uncertain" && typeof input !== "string") priorTake.current = input;
        spoken(result.assessment, card || daily ? -1 : turn);
        return;
      }
      setHistory([...history.slice(-9), result]);
      setText("");
      setTranslation(false);
      if (typeof input !== "string") spoken(result.assessment);
      audio.speak(result.english);
    } catch {
      if (!controller.signal.aborted) setError("No se pudo enviar tu frase. Volvé a intentarlo.");
    } finally {
      if (current.current === controller) setStatus("idle");
    }
  }

  async function record() {
    if (busy) return;
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Para grabar necesitás un navegador con micrófono y conexión segura. También podés escribir.");
      return;
    }
    const controller = new AbortController();
    current.current = controller;
    setStatus("opening");
    audio.stop();
    let stream: MediaStream | undefined;
    const release = () => stream?.getTracks().forEach(track => track.stop());
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (controller.signal.aborted) return release();
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(type => MediaRecorder.isTypeSupported(type));
      const mic = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorder.current = mic;
      const chunks: Blob[] = [];
      const begin = performance.now();
      const timer = window.setInterval(() => {
        const elapsed = Math.floor((performance.now() - begin) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 30 && mic.state === "recording") mic.stop();
      }, 200);
      const cleanup = () => {
        window.clearInterval(timer);
        release();
        if (recorder.current === mic) recorder.current = null;
      };
      controller.signal.addEventListener("abort", () => {
        if (mic.state === "recording") mic.stop();
        cleanup();
      }, { once: true });
      mic.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      mic.onerror = () => {
        controller.abort();
        setStatus("idle");
        setError("Se interrumpió la grabación. Probá de nuevo.");
      };
      mic.onstop = () => {
        cleanup();
        if (controller.signal.aborted) return;
        const file = new Blob(chunks, { type: mic.mimeType || chunks[0]?.type });
        if (file.size) void send(file, controller);
        else {
          setError("No recibimos audio. Revisá el micrófono.");
          setStatus("idle");
        }
      };
      mic.start();
      start();
      setSeconds(0);
      setStatus("recording");
    } catch {
      release();
      if (controller.signal.aborted) return;
      controller.abort();
      setError("No se pudo abrir el micrófono. Revisá el permiso del navegador o escribí la respuesta.");
      setStatus("idle");
    }
  }

  return <section className={styles.voice}>
    {!drill && <div className={styles.mode} role="group" aria-label="Tipo de conversación">
      <button disabled={busy} aria-pressed={!liveMode} onClick={() => { setLiveMode(false); setNotice(""); setError(""); }}>Por turnos</button>
      <button disabled={busy} aria-pressed={liveMode} onClick={() => { audio.stop(); setLiveMode(true); setError(""); }}>En vivo</button>
    </div>}
    {scene && <p className={styles.task}>{scene.task}</p>}
    {liveMode ? <>
      <fieldset className={styles.correction} disabled={status === "connecting" || (status === "live" && !!pending)}>
        <legend>Corrección en vivo</legend>
        <div className={styles.mode}>
          {correctionModes.map(mode => <button key={mode} type="button" aria-pressed={mode === correction}
            onClick={() => chooseCorrection(mode)}>{corrections[mode].label}</button>)}
        </div>
        <p className={styles.caption} role="status">{status === "live" && pending
          ? "Cambiando a " + corrections[pending].label + "…" : corrections[correction].description}</p>
        {status === "live" && error && <p role="alert" className={styles.notice}>{error}</p>}
      </fieldset>
      <div className={styles.bubble}>
        <p className={styles.speaker}>{lesson.speaker} · Voz generada por IA</p>
        <p className={styles.quote} lang={captions.teacher ? undefined : "en"}>{captions.teacher || scene?.prompt || lesson.turns[0].prompt}</p>
      </div>
      {captions.student && <p className={styles.feedback}><span className={styles.caption}>Vos · </span><span lang="en">{captions.student}</span></p>}
      <div className={styles.row}>
        {busy ? <button className={ui.button + " " + ui.danger} onClick={() => {
          current.current?.abort(); setStatus("idle"); setNotice("Micrófono apagado.");
        }}>{status === "live" ? "Finalizar llamada" : "Cancelar"}</button>
          : <button className={ui.button + " " + ui.primary} onClick={call}>Iniciar llamada</button>}
        <span role="status" className={status === "live" ? styles.good : styles.caption}>
          {status === "live" ? "En vivo · Micrófono activo" : busy ? "Conectando…" : notice}
        </span>
      </div>
      <p className={styles.caption}>Al iniciar, el micrófono transmite directamente a OpenAI {daily ? "hasta terminar este tramo de conversación" : "durante hasta 9 minutos"}.
        La llamada consume saldo de la API. Podés interrumpir a la IA o pedirle que hable más lento.</p>
      <p className={styles.caption}>Al terminar, OpenAI analiza los subtítulos aproximados en una consulta adicional.
        En PocketBase se guardan el resumen y las frases corregidas para tus próximas prácticas. No guardamos el audio ni la charla completa.</p>
    </> : <>
    {turn !== undefined && card && <p className={styles.task}>{card.note.tip}</p>}
    {turn !== undefined && !card && <div className={styles.row}>
      <p className={styles.caption}>Escuchá y repetí la frase en voz alta.</p>
      <div className={styles.turns} role="group" aria-label="Elegir frase">
        {phrases.map((item, i) => <button key={i} disabled={busy}
          className={ui.tab} aria-pressed={i === turn} onClick={() => { if (i !== turn) selectTurn(i); }}>
          {i + 1}
        </button>)}
      </div>
    </div>}
    {turn !== undefined && daily && <p className={styles.caption}>{daily.phrases[turn].note}</p>}
    <div className={styles.bubble}>
      <div className={styles.row}>
        <span className={styles.speaker}>{turn === undefined ? lesson.speaker + " · IA" : card ? "De tu llamada" : "Frase " + (turn + 1)}</span>
        {audio.supported && <>
          <button disabled={busy} className={styles.listen} onClick={() => audio.speak(prompt)}>
            <SoundIcon active={audio.playing === prompt} /> Escuchar
          </button>
          <button disabled={busy} className={styles.slower} onClick={() => audio.speak(prompt, true)}>Más lento</button>
        </>}
      </div>
      <p className={styles.quote} lang="en" aria-live="polite">{prompt}</p>
      <button className={styles.help} aria-expanded={translation} onClick={() => setTranslation(!translation)}>
        {translation ? "Ocultar traducción" : "Ver traducción"}
      </button>
      {translation && <p>{drill?.meaning ?? last?.spanish ?? scene?.translation ?? lesson.turns[0].translation}</p>}
    </div>
    {(!audio.supported || audio.failed) && <p className={styles.notice}>No se pudo reproducir la voz. Podés leer la respuesta.</p>}
    {drill && attempts.some(item => item.outcome !== "uncertain") && <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" disabled={busy} checked={compare} onChange={event => setCompare(event.target.checked)} />
      Enviar también mi última toma evaluada para comparar las dos pronunciaciones
    </label>}
    <div className={styles.row}>
      {status === "idle" && <button className={ui.button + " " + ui.primary} onClick={record}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="9" y="2" width="6" height="13" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v5" />
        </svg>{drill ? assessment ? "Volver a intentar" : "Grabar mi frase" : "Hablar"}
      </button>}
      {status === "recording" && <button className={ui.button + " " + ui.primary}
        onClick={() => { if (recorder.current?.state === "recording") recorder.current.stop(); }}>
        Detener y enviar · {seconds} s
      </button>}
      {status === "opening" && <p role="status">Abriendo micrófono…</p>}
      {status === "waiting" && <p role="status">{drill ? "Escuchando tu pronunciación…" : "Preparando la respuesta…"}</p>}
      {busy && <button className={ui.button} onClick={() => {
        current.current?.abort();
        setStatus("idle");
      }}>Cancelar</button>}
      {last && !busy && <button className={styles.link} onClick={() => {
        audio.stop(); setHistory([]); setText(""); setError(""); setTranslation(false);
      }}>Reiniciar charla</button>}
      {turn !== undefined && !card && assessment && !busy && <button className={styles.link}
        onClick={() => selectTurn((turn + 1) % phrases.length)}>Otra frase →</button>}
    </div>
    {!drill && <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={evaluate} disabled={busy} onChange={event => setEvaluate(event.target.checked)} />
      Evaluar mi pronunciación en cada turno de voz
    </label>}
    {assessment && <section className={styles.assessment} aria-live="polite">
      <p className={styles.caption}>Pronunciación · Orientación de la IA</p>
      <h3 className={assessment.outcome === "clear" ? styles.good : ui.panelTitle}>
        {assessment.outcome === "uncertain" ? "Sin calificar" : focus[assessment.outcome]}
      </h3>
      <p>{assessment.feedback}</p>
      {previous && assessment.outcome !== "uncertain" && <p className={styles.caption}>
        Intento anterior · {focus[previous.outcome as keyof typeof focus]}
      </p>}
      {assessment.outcome !== "uncertain" && assessment.phrase && <div className={styles.row}>
        <span className={styles.fragment} lang="en">{assessment.phrase}</span>
        {audio.supported && <button disabled={busy} className={styles.link} onClick={() => audio.speak(assessment.phrase, true)}>
          <SoundIcon active={audio.playing === assessment.phrase} /> Escuchar despacio
        </button>}
      </div>}
    </section>}
    <p className={styles.caption}>Al detener o a los 30 s, enviamos tu audio a OpenAI. Podés cancelar antes.
      {drill ? " La toma anterior queda en memoria hasta cambiar de frase o salir." : " Epixodo no guarda la grabación ni la charla."}</p>
    {last && <div className={styles.feedback}>
      <p><span className={styles.caption}>Tu frase · </span><span lang="en">{last.student}</span></p>
      <p>{last.tip}</p>
      <button className={styles.link} disabled={busy} onClick={() => {
        audio.stop();
        setText(last.student);
        setHistory(history.slice(0, -1));
        setTranslation(false);
      }}>Corregir mi frase</button>
    </div>}
    {error && <p role="alert" className={styles.notice}>{error}</p>}
    {!drill && <form className={styles.composer} onSubmit={event => {
      event.preventDefault();
      if (text.trim() && !busy) void send(text.trim(), new AbortController());
    }}>
      <input lang="en" className={ui.control + " px-3"} placeholder="Escribí en inglés" aria-label="Respuesta escrita"
        maxLength={600} value={text} disabled={busy} onChange={event => setText(event.target.value)} />
      <button className={ui.button} disabled={busy || !text.trim()}>Enviar</button>
    </form>}
    {history.length > 1 && <details>
      <summary className="cursor-pointer">Turnos anteriores</summary>
      {history.slice(0, -1).map((turn, i) => <div className="mt-3" key={i} lang="en">
        <p>{turn.student}</p><p className="text-(--accent)">{turn.english}</p>
      </div>)}
    </details>}
    </>}
  </section>;
}
