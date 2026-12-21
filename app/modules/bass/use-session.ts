import { useCallback, useEffect, useRef, useState } from "react";
import { getTodayDateOnly, isValidDateOnly } from "../../lib/tasks";
import { goal, lessonVersion, type Lesson } from "./course";
import { position, type Practice, type Progress } from "./practice";
import { validReport } from "./evaluation";

type Draft = {
  owner: string;
  data: Practice;
  offset: number;
  elapsed: number;
  closing: boolean;
  submitted: boolean;
};
const key = "epixodo:bass";

function restore(owner: string): Draft | null {
  try {
    const draft: Draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    const lesson = draft?.data && lessonVersion(draft.data.lesson_id, draft.data.lesson_version);
    if (draft?.owner === owner && lesson &&
        isValidDateOnly(draft.data.practice_date) && draft.elapsed >= 0 && draft.offset >= 0 &&
        draft.offset + draft.elapsed / 1000 <= goal) {
      if (draft.data.practice_report != null && !validReport(draft.data.practice_report,lesson)) delete draft.data.practice_report;
      return draft;
    }
    sessionStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
  return null;
}

export function useSession(owner: string, stopAudio: () => void, saved: () => void,
  clearReport: () => void, interruptGuide: () => void) {
  const [draft, setDraft] = useState(() => restore(owner));
  const live = useRef(draft);
  const since = useRef<number | null>(null);
  const [running, setRunning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);

  const write = useCallback((value: Draft | null) => {
    live.current = value;
    setDraft(value);
    try {
      if (value) sessionStorage.setItem(key, JSON.stringify(value));
      else sessionStorage.removeItem(key);
    } catch { setStorageError(true); }
  }, []);

  const pause = useCallback((keepInput = false) => {
    since.current = null;
    setRunning(false);
    if (!keepInput) stopAudio();
  }, [stopAudio]);

  // Integrate monotonic intervals, retaining fractions across pauses and reloads.
  const capture = useCallback((halt = false, keepInput = false) => {
    const current = live.current;
    if (!current || since.current === null) return;
    const now = performance.now();
    const limit = (goal - current.offset) * 1000;
    const elapsed = Math.min(limit, current.elapsed + now - since.current);
    const active_seconds = Math.floor(elapsed / 1000);
    if (halt || elapsed >= limit || active_seconds !== current.data.active_seconds) {
      if (position(current.offset + active_seconds).index !== position(current.offset + current.data.active_seconds).index) interruptGuide();
      since.current = now;
      write({ ...current, elapsed, closing: elapsed >= limit, data: { ...current.data, active_seconds } });
    }
    if (halt || elapsed >= limit) pause(keepInput && elapsed < limit);
  }, [interruptGuide, pause, write]);

  useEffect(() => {
    const hide = () => { if (document.hidden) capture(true); };
    const leave = () => capture(true);
    const logout = () => { pause(); write(null); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", leave);
    window.addEventListener("epixodo:logout", logout);
    return () => {
      leave();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("epixodo:logout", logout);
    };
  }, [capture, pause, write]);
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => capture(), 200);
    return () => window.clearInterval(timer);
  }, [capture, running]);

  function start(lesson: Lesson, summary: Progress, bpm: number) {
    if (!live.current) {
      if (summary.date !== getTodayDateOnly()) return;
      const data: Practice = {
        lesson_id: lesson.id, lesson_version: lesson.version, tempo_bpm: bpm,
        practice_date: summary.date, session_key: crypto.randomUUID(),
        active_seconds: 0, assessment: "pending", notes: "",
      };
      write({ owner, data, offset: summary.offsets[lesson.id] ?? 0, elapsed: 0, closing: false, submitted: false });
    }
    since.current = performance.now();
    setRunning(true);
    setError("");
  }

  function update(changes: Partial<Practice>) {
    const current = live.current;
    if (current && !current.submitted) write({ ...current, data: { ...current.data, ...changes } });
  }
  function close(closing: boolean) {
    capture(true);
    stopAudio();
    if (live.current) write({ ...live.current, closing });
  }
  function discard() {
    if (!window.confirm("¿Descartar esta práctica sin guardar?")) return;
    pause();
    clearReport();
    write(null);
    setError("");
  }
  async function save() {
    if (!draft || saving) return;
    const pending = { ...draft, submitted: true };
    write(pending);
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/bass", {
        method: "PUT", headers: { "Content-Type": "application/json", "X-Workspace-Owner": owner },
        body: JSON.stringify(pending.data),
      });
      const result = await response.json();
      if (live.current !== pending) return;
      if (!response.ok || !result.saved) {
        if (response.status === 400) write({ ...pending, submitted: false });
        setError(result.error || "No se confirmó el guardado.");
        return;
      }
      write(null);
      saved();
    } catch {
      setError("No se confirmó el guardado. Reintentá con los mismos datos.");
    } finally { setSaving(false); }
  }
  return { draft, running, saving, error, storageError, start, pause: () => capture(true),
    pauseWithInput: () => capture(true, true), update, close, discard, save };
}
