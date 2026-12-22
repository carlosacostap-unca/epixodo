import { useEffect, useRef, useState } from "react";
import { rates, type Level } from "./coach";

export function hasSpeech() {
  return Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
}

export function useSpeech(level: Level = 1) {
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  const supported = hasSpeech();
  const [playing, setPlaying] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      if (active.current) {
        active.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  function speak(text: string, slow = false, onPlayed?: () => void) {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = slow ? 0.68 : rates[level];
    const finish = (error: boolean) => {
      if (active.current !== utterance) return;
      active.current = null;
      setPlaying("");
      setFailed(error);
      if (!error) onPlayed?.();
    };
    utterance.onend = () => finish(false);
    utterance.onerror = () => finish(true);
    active.current = utterance;
    setPlaying(text);
    setFailed(false);
    try {
      synth.cancel();
      synth.speak(utterance);
    } catch {
      finish(true);
    }
  }

  function stop() {
    if (!active.current) return;
    active.current = null;
    window.speechSynthesis.cancel();
    setPlaying("");
  }

  return { supported, failed, playing, speak, stop };
}

export function SoundIcon({ active }: { active: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {active ? <path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4" />
        : <path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />}
    </svg>
  );
}
