import { getTodayDateOnly, isValidDateOnly } from "../../lib/tasks";
import { goal, newDay, reconcile, stageAt, stages, type Day, type History, type Report } from "./day";
import { readProgress, storageKey, type Progress } from "./progress";
import { addAttempt, type Assessment } from "./coach";
import { introduce } from "./review";

type Pending = { base: Day; day: Day; sent?: Day };

function readDraft(raw: string | null): Pending | null {
  if (!raw) return null;
  const pending: Pending = JSON.parse(raw);
  const date = pending?.day?.practice_date;
  if (!isValidDateOnly(date)) return null;
  for (const item of [pending.base, pending.day, pending.sent ?? pending.day]) {
    if (item?.practice_date !== date || !Number.isInteger(item.active_seconds) ||
        item.active_seconds < 0 || item.active_seconds > goal || !Number.isInteger(item.voice_turns) ||
        item.voice_turns < 0 || item.voice_turns > 10000 || typeof item.revision !== "string" ||
        (item.revision !== "" && !/^[a-f0-9-]{36}$/i.test(item.revision))) return null;
    item.progress = readProgress(JSON.stringify(item.progress));
  }
  return pending.day.revision ? pending : null;
}
type State = {
  day: Day; history: History; ready: boolean; running: boolean;
  pending: boolean; error: string; localError: boolean;
};

export function createSession(owner: string, date: string) {
  const key = "epixodo:english:pending:" + owner;
  const headers = { "X-Workspace-Owner": owner, "Content-Type": "application/json" };
  let state: State = { day: newDay(date), history: [], ready: false, pending: false, running: false, error: "", localError: false };
  const listeners = new Set<() => void>();
  let base = state.day;
  let sent: Day | undefined;
  let busy = false;
  let since = 0;
  let fraction = 0;
  let mounted = false;
  let guided = false;

  function update(change: Partial<State>) {
    state = { ...state, ...change };
    listeners.forEach(notify => notify());
  }

  function cache() {
    try {
      if (state.pending) localStorage.setItem(key, JSON.stringify({ base, day: state.day, sent }));
      else if (JSON.parse(localStorage.getItem(key) || "null")?.day?.revision === state.day.revision) localStorage.removeItem(key);
    } catch { update({ localError: true }); }
  }

  async function load(day: string): Promise<Report> {
    const response = await fetch("/api/english?date=" + day, { headers, cache: "no-store" });
    if (!response.ok) throw new Error("load");
    return response.json();
  }

  async function put(day: Day, previous: string) {
    const response = await fetch("/api/english", {
      method: "PUT", headers, keepalive: true, body: JSON.stringify({ ...day, previous }),
    });
    if (response.status === 409) return false;
    if (!response.ok || !(await response.json()).saved) throw new Error("save");
    return true;
  }

  async function flush() {
    if (busy || !state.pending) return;
    busy = true;
    update({ error: "" });
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        sent ??= state.day;
        cache();
        if (await put(sent, base.revision)) {
          base = sent;
          sent = undefined;
          update({ pending: state.day.revision !== base.revision });
          cache();
          if (!state.pending || (state.running && state.day.progress === base.progress &&
              state.day.voice_turns === base.voice_turns)) return;
        } else {
          const { day } = await load(date);
          update({ day: reconcile(base, state.day, day) });
          base = day;
          sent = undefined;
          cache();
        }
      }
      if (state.pending) throw new Error("busy");
    } catch {
      update({ error: "No se confirmó el guardado. Quedan cambios pendientes." });
    } finally { busy = false; }
  }

  async function startSync() {
    if (busy) return;
    if (state.ready) return flush();
    busy = true;
    update({ error: "" });
    try {
      let pending: Pending | null = null;
      let legacy: string | null = null;
      try {
        legacy = localStorage.getItem(storageKey(owner));
        pending = readDraft(localStorage.getItem(key));
      } catch { update({ localError: true }); }
      // Restore yesterday's final pause before carrying its exercise results forward.
      if (pending && pending.day.practice_date !== date) {
        const { day } = await load(pending.day.practice_date);
        const restored = restore(pending, day);
        if (restored.revision !== day.revision && !await put(restored, day.revision)) throw new Error("conflict");
        if (readDraft(localStorage.getItem(key))?.day.revision === pending.day.revision) localStorage.removeItem(key);
        pending = null;
      }
      const result = await load(date);
      if (!mounted) return;
      base = result.day;
      let day = pending ? restore(pending, base) : base;
      if (!result.started && !pending && legacy) {
        day = { ...base, progress: readProgress(legacy), revision: crypto.randomUUID() };
      }
      update({ day, history: result.history, ready: true, pending: day.revision !== base.revision });
      cache();
    } catch {
      update({ error: "No se pudo cargar la práctica desde PocketBase." });
    } finally { busy = false; }
    if (mounted && state.pending) void flush();
  }

  function restore(draft: Pending, remote: Day) {
    if (draft.day.revision === remote.revision) return remote;
    if (draft.base.revision === remote.revision) return draft.day;
    const saved = draft.sent?.revision === remote.revision ? draft.sent : draft.base;
    return reconcile(saved, draft.day, remote);
  }

  function edit(change: Partial<Day>, immediately = true) {
    update({ day: { ...state.day, ...change, revision: crypto.randomUUID() }, pending: true });
    cache();
    if (immediately) void flush();
  }

  function tick(pause = false) {
    if (!state.running) return;
    const now = performance.now();
    const elapsed = fraction + now - since;
    const limit = guided ? stages[stageAt(state.day.active_seconds)]?.end ?? goal : goal;
    const seconds = Math.min(limit, state.day.active_seconds + Math.floor(elapsed / 1000));
    since = now;
    fraction = elapsed % 1000;
    if (seconds !== state.day.active_seconds) edit({ active_seconds: seconds }, false);
    if (pause || seconds >= limit || getTodayDateOnly() !== date) update({ running: false });
    if (!state.running || seconds - base.active_seconds >= 30 && !state.error) void flush();
  }

  function start() {
    if (!state.ready || state.running || state.day.active_seconds >= goal || getTodayDateOnly() !== date) return;
    since = performance.now();
    update({ running: true });
  }

  function connect() {
    mounted = true;
    void startSync();
    const timer = window.setInterval(() => tick(), 250);
    const pause = () => tick(true);
    const hide = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", pause);
    window.addEventListener("epixodo:logout", pause);
    window.addEventListener("online", startSync);
    return () => {
      mounted = false;
      window.clearInterval(timer);
      pause();
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("epixodo:logout", pause);
      window.removeEventListener("online", startSync);
    };
  }

  return {
    connect, start, pause: () => tick(true), retry: startSync,
    guide: (enabled: boolean) => { guided = enabled; },
    save: (progress: Progress) => edit({ progress }),
    spoken: (assessment?: Assessment, turn = -1) => {
      let progress = assessment && assessment.outcome !== "uncertain"
        ? addAttempt(state.day.progress, turn, assessment.outcome) : state.day.progress;
      const result = progress.guided;
      if (guided && result?.date === date && assessment && assessment.outcome !== "uncertain") {
        progress = { ...progress, guided: { ...result, oral: result.oral + 1,
          clear: result.clear + Number(assessment.outcome === "clear") } };
      }
      if (turn >= 0 && progress === state.day.progress) return;
      edit({
        voice_turns: Math.min(10000, state.day.voice_turns + 1),
        progress: turn < 0 ? progress : introduce(progress, turn, assessment?.outcome === "clear", date),
      });
    },
    snapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  };
}
