"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import s from "./pocket.module.css";

type Recognition = {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: { transcript: string }[][] }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
};
type VoiceWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

function speak(text: string) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const speech = new SpeechSynthesisUtterance(text);
  speech.lang = "es-AR";
  window.speechSynthesis.speak(speech);
}

export default function Voice({ owner, companion, listen, reading, onAdd }: {
  owner: string; companion: boolean; listen: boolean; reading: string; onAdd: (title: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const [notice, setNotice] = useState("");
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [reply, setReply] = useState("");
  const conversation = useRef<string | undefined>(undefined);
  const recognition = useRef<Recognition | null>(null);
  const request = useRef<AbortController | null>(null);

  function stop() {
    const current = recognition.current;
    recognition.current = null;
    current?.abort();
  }

  function record() {
    stop();
    window.speechSynthesis?.cancel();
    setReply("");
    setNotice("");
    const browser = window as VoiceWindow;
    const Recognizer = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognizer) {
      setNotice("Usá el micrófono del teclado o escribí.");
      return;
    }
    try {
      const mic = new Recognizer();
      recognition.current = mic;
      mic.lang = "es-AR";
      mic.onresult = event => {
        if (recognition.current === mic) setDraft(event.results[0][0].transcript.trim());
      };
      mic.onerror = event => {
        if (recognition.current !== mic) return;
        setNotice(event.error === "not-allowed" ? "Micrófono bloqueado. Podés escribir." : "No te escuché. Probá otra vez.");
        setListening(false);
      };
      mic.onend = () => {
        if (recognition.current !== mic) return;
        recognition.current = null;
        setListening(false);
      };
      mic.start();
      setListening(true);
    } catch {
      stop();
      setListening(false);
      setNotice("No se pudo abrir el micrófono. Podés escribir.");
    }
  }

  const beginDictation = useEffectEvent(record);
  useEffect(() => {
    const timer = listen ? window.setTimeout(() => { if (!document.hidden) beginDictation(); }, 0) : undefined;
    function pause() {
      if (!document.hidden) return;
      stop();
      setListening(false);
      window.speechSynthesis?.cancel();
    }
    document.addEventListener("visibilitychange", pause);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", pause);
      stop();
      request.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, [listen]);

  async function send() {
    if (!draft.trim() || !companion || sending || listening) return;
    const controller = new AbortController();
    request.current = controller;
    setSending(true);
    setNotice("");
    try {
      const response = await fetch("/api/companion/messages", {
        method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json", "X-Workspace-Owner": owner },
        body: JSON.stringify({ content: draft.trim(), conversationId: conversation.current }),
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (data.conversation?.id) conversation.current = data.conversation.id;
      if (data.userMessage) setDraft("");
      if (!response.ok || !data.assistantMessage?.content) {
        setNotice(data.userMessage ? "Mensaje guardado sin respuesta. Revisá Compañía." : "No se pudo enviar. Revisá Compañía.");
        return;
      }
      setReply(data.assistantMessage.content);
      if (!document.hidden) speak(data.assistantMessage.content);
    } catch {
      if (!controller.signal.aborted) setNotice("Revisá Compañía antes de volver a enviar.");
    } finally {
      if (!controller.signal.aborted) setSending(false);
    }
  }

  if (reply) return <div className={s.voice}>
    <p className={s.answer} role="status">{reply}</p>
    <div className={s.controls}>
      <button onClick={() => window.speechSynthesis?.cancel()}>Silenciar</button>
      <button onClick={record}>Responder</button>
      <button onClick={() => { window.speechSynthesis?.cancel(); setReply(""); }}>Escribir</button>
    </div>
  </div>;

  return <div className={s.voice}>
    <p role="status">{listening ? "Te escucho…" : sending ? "Enviando a Compañía…" : notice ||
      (draft.trim().length > 200 ? "Máximo de 200 caracteres por tarea." : "Revisá el texto antes de enviarlo.")}</p>
    <input aria-label="Mensaje o tarea" value={draft} maxLength={6000} disabled={listening || sending}
      placeholder="Escribí o dictá…" onChange={e => { setDraft(e.target.value); setNotice(""); }} />
    <div className={s.controls}>
      <button disabled={sending} onClick={() => {
        if (!listening) return record();
        stop();
        setListening(false);
      }}>{listening ? "Cancelar" : "Dictar"}</button>
      {draft.trim() ? <>
        <button disabled={sending || listening || draft.trim().length > 200} onClick={() => onAdd(draft.trim())}>+ Tarea hoy</button>
        {companion && <button disabled={sending || listening} onClick={send}>Compañía ↗</button>}
      </> : <button disabled={sending || listening} onClick={() => {
        if (!window.speechSynthesis) setNotice("Este navegador no puede leer en voz alta.");
        else speak(reading);
      }}>Leer en voz alta</button>}
    </div>
  </div>;
}
