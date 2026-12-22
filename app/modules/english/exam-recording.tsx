import { useEffect, useRef, useState } from "react";
import ui from "../../components/workspace-screen.module.css";
import styles from "./english.module.css";

function Playback({ audio }: { audio: Blob }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(audio);
    const player = ref.current!;
    player.src = url;
    return () => { player.pause(); URL.revokeObjectURL(url); };
  }, [audio]);
  return <audio className="w-full" controls ref={ref} aria-label="Tu respuesta oral"/>;
}

export default function ExamRecording({ audio, save, busy, change, waiting }: {
  audio?: Blob; save: (audio: Blob) => void; busy: boolean; change: (busy: boolean) => void; waiting: boolean;
}) {
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [recording, setRecording] = useState(false);
  const current = useRef<AbortController | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    const cancel = () => current.current?.abort();
    const hide = () => { if (document.hidden) cancel(); };
    window.addEventListener("pagehide", cancel);
    window.addEventListener("epixodo:logout", cancel);
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancel();
      window.removeEventListener("pagehide", cancel);
      window.removeEventListener("epixodo:logout", cancel);
      document.removeEventListener("visibilitychange", hide);
    };
  }, []);

  async function record() {
    if (current.current || waiting) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return setError("Necesitás un navegador con grabación de audio para completar el examen.");
    }
    const controller = new AbortController();
    current.current = controller;
    change(true);
    setError("");
    let stream: MediaStream | undefined;
    let timer: number | undefined;
    const release = () => stream?.getTracks().forEach(track => track.stop());
    controller.signal.addEventListener("abort", () => {
      window.clearInterval(timer);
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
      recorder.current = null;
      current.current = null;
      setRecording(false);
      change(false);
    }, { once: true });
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (controller.signal.aborted) return release();
      const mimeType = ["audio/webm;codecs=opus","audio/mp4","audio/ogg;codecs=opus"].find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw new Error("format");
      const mic = new MediaRecorder(stream, { mimeType });
      recorder.current = mic;
      const chunks: Blob[] = [];
      mic.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      mic.onerror = () => {
        if (controller.signal.aborted) return;
        controller.abort();
        setError("Se interrumpió la grabación. Probá otra vez.");
      };
      mic.onstop = () => {
        if (controller.signal.aborted) return;
        controller.abort();
        const file = new Blob(chunks, { type: mic.mimeType || mimeType });
        if (file.size > 0 && file.size <= 5242880) save(file);
        else setError("La toma quedó vacía o excede 5 MB. Volvé a grabar.");
      };
      const begin = performance.now();
      mic.start();
      setRecording(true);
      setSeconds(0);
      timer = window.setInterval(() => {
        const elapsed = Math.floor((performance.now() - begin) / 1000);
        setSeconds(elapsed);
        if (elapsed >= 30 && mic.state === "recording") mic.stop();
      }, 200);
    } catch {
      if (controller.signal.aborted) return;
      controller.abort();
      setError("No pudimos grabar. Revisá el permiso del micrófono y el formato de audio del navegador.");
    }
  }

  return <>
    {audio && !busy && <Playback audio={audio}/>}
    <div className={styles.row}>
      {!busy ? <button className={ui.button} disabled={waiting} onClick={record}>{audio ? "Volver a grabar" : "Grabar respuesta"}</button> : <>
        {recording ? <button className={ui.button + " " + ui.danger} onClick={() => {
          if (recorder.current?.state === "recording") recorder.current.stop();
        }}>Detener · {seconds}/30 s</button> : <span>Abriendo el micrófono…</span>}
        <button className={styles.link} onClick={() => current.current?.abort()}>Cancelar grabación</button>
      </>}
    </div>
    {error && <p role="alert" className={styles.notice}>{error}</p>}
  </>;
}
