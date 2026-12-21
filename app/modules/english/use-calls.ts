import { useCallback, useEffect, useState } from "react";
import { type Call, type CallDraft, type PersonalCard, type TranscriptLine } from "./memory";

function merge(current: Call[], incoming: Call[]) {
  const saved = new Map(current.map(call => [call.call_key, call]));
  for (const call of incoming) saved.set(call.call_key, call);
  return Array.from(saved.values()).sort((a, b) => b.created.localeCompare(a.created));
}

export function useCalls(owner: string, date: string) {
  const [calls, setCalls] = useState<Call[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState<CallDraft[]>([]);
  const [message, setMessage] = useState("");
  const [latest, setLatest] = useState("");
  const [rating, setRating] = useState(false);
  const [ratingMessage, setRatingMessage] = useState("");
  const url = "/api/english?calls=1&date=" + date;

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await fetch(url, { headers: { "X-Workspace-Owner": owner }, signal, cache: "no-store" });
      if (!response.ok) throw new Error();
      const history: Call[] = await response.json();
      if (!signal?.aborted) {
        setCalls(current => merge(history, current));
        setLoadFailed(false);
      }
    } catch { if (!signal?.aborted) setLoadFailed(true); }
  }, [url, owner]);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = () => { void load(controller.signal); };
    const timer = window.setTimeout(refresh, 0);
    window.addEventListener("online", refresh);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
      window.removeEventListener("online", refresh);
    };
  }, [load]);

  async function send(method: string, data: unknown): Promise<Call> {
    const body = JSON.stringify(data);
    const response = await fetch(url, {
      method, headers: { "Content-Type": "application/json", "X-Workspace-Owner": owner },
      body, keepalive: method === "POST" && new Blob([body]).size < 55000,
    });
    if (!response.ok) throw new Error();
    const call: Call = await response.json();
    setCalls(current => merge(current, [call]));
    return call;
  }

  async function save(draft: CallDraft) {
    setPending(value => value + 1);
    setFailed(items => items.filter(item => item.call_key !== draft.call_key));
    try {
      const call = await send("POST", draft);
      setLatest(call.call_key);
    } catch {
      setFailed(items => [...items, draft]);
    } finally { setPending(value => value - 1); }
  }

  function ended(lesson: string, lines: TranscriptLine[]) {
    setLatest("");
    if (!lines.some(line => line.speaker === "student" && /[\p{L}\p{N}]/u.test(line.text))) {
      setMessage("No se detectó tu voz en los subtítulos. La llamada quedó sin evaluar.");
      return;
    }
    setMessage("");
    void save({ call_key: crypto.randomUUID(), practice_date: date, lesson, lines });
  }

  async function rate({ call, index }: PersonalCard, remembered: boolean) {
    if (rating) return;
    setRating(true);
    try {
      const result = await send("PATCH", { call_key: call.call_key, index, date, remembered });
      const note = result.summary.notes[index];
      setRatingMessage("«" + note.target + "» vuelve el " + note.due.split("-").reverse().join("/") + ".");
    } catch { setRatingMessage("No se guardó el repaso. Volvé a intentarlo."); }
    finally { setRating(false); }
  }

  return {
    calls, pending, failed, loadFailed, save, load, ended, rate, rating, ratingMessage, message,
    latest: calls.find(call => call.call_key === latest),
    dismiss: () => { setLatest(""); setMessage(""); },
  };
}

export type CallLog = ReturnType<typeof useCalls>;
