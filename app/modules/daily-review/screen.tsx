"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useWorkspaceMemory } from "../../components/workspace-provider";
import { useBrowserValue } from "../../hooks/use-browser-value";
import ui from "../../components/workspace-screen.module.css";
import { answerLimit, emptyAnswers, parseReviewAnswers, reviewQuestions, type ReviewAnswers } from "../../lib/daily-review";
import { getTodayDateOnly, isValidDateOnly } from "../../lib/tasks";

const dateFormat = new Intl.DateTimeFormat("es-AR", { dateStyle: "long", timeZone: "UTC" });
const formatDate = (date: string) => dateFormat.format(new Date(date + "T12:00:00Z"));

export default function DailyReviewScreen() {
  const today = useBrowserValue(getTodayDateOnly);
  const [selection, setSelection] = useState<string>();
  const date = selection ?? today;
  if (!date) return null;
  return <ReviewDay key={date} date={date} today={today} onSelect={setSelection} />;
}

function ReviewDay({ date, today, onSelect }: { date: string; today: string; onSelect: (date: string) => void }) {
  const memory = useWorkspaceMemory();
  const draftKey = `daily-review:${date}`;
  const url = `/api/daily-review?date=${date}`;
  const [answers, setAnswers] = useState(emptyAnswers);
  const [dates, setDates] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        if (controller.signal.aborted) return;
        const draft = memory.get(draftKey) as ReviewAnswers | undefined;
        setAnswers(draft ?? parseReviewAnswers(data.review) ?? emptyAnswers);
        setDates(data.dates);
        setSaved(Boolean(data.review) && !draft);
        setReady(true);
      } catch {
        if (!controller.signal.aborted) setError("No se pudo cargar el cierre. Volvé a intentarlo.");
      }
    }
    void load();
    return () => controller.abort();
  }, [url, draftKey, memory, attempt]);

  function edit(field: keyof ReviewAnswers, value: string) {
    const next = { ...answers, [field]: value };
    memory.set(draftKey, next);
    setAnswers(next);
    setSaved(false);
    setError("");
  }

  async function remove() {
    if (!window.confirm(`¿Eliminar tu cierre del ${formatDate(date)}?`)) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(url, { method: "DELETE" });
      if (!response.ok) throw new Error();
      memory.delete(draftKey);
      setAnswers(emptyAnswers);
      setDates((days) => days.filter((day) => day !== date));
      setSaved(false);
    } catch {
      setError("No se pudo eliminar el cierre. Volvé a intentarlo.");
    } finally {
      setSaving(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch(url, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(answers),
      });
      if (!response.ok) {
        const data = await response.json();
        setError(data.error);
        return;
      }
      const data = await response.json();
      if (memory.get(draftKey) === answers) memory.delete(draftKey);
      setAnswers(data.answers);
      setDates((current) => current.includes(date) ? current : [...current, date].sort().reverse());
      setSaved(true);
    } catch {
      setError("No se pudo guardar el cierre. Volvé a intentarlo.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className={`${ui.screen} [--accent:#c5c5fa]`}>
      <div className="mx-auto max-w-4xl">
        <header className={`${ui.header} ${ui.heading} pb-4`}>
          <h1 className={ui.title}>Cierre del día</h1>
          <label className={ui.label}>Fecha del cierre
            <input className={`${ui.control} px-3`} type="date" value={date} max={today} disabled={saving}
              onChange={(event) => {
                const next = event.target.value;
                if (isValidDateOnly(next) && next <= today) onSelect(next);
              }} />
          </label>
        </header>
        {error && <p role="alert" className="mb-3 text-sm text-red-200">{error}</p>}
        {ready ? (
          <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
            <form onSubmit={save} className={`${ui.panel} grid gap-6 p-5 sm:p-7`}>
              <h2 className="text-sm font-semibold text-(--accent)"><time dateTime={date}>{formatDate(date)}</time></h2>
              {reviewQuestions.map(({ field, question }) => (
                <label key={field} className="grid gap-2">
                  <span className="font-serif text-xl leading-tight">{question}</span>
                  <textarea className={`${ui.control} w-full resize-y px-3 py-2`} rows={3} maxLength={answerLimit}
                    value={answers[field]} disabled={saving} onChange={(event) => edit(field, event.target.value)} />
                </label>
              ))}
              <div className="flex flex-wrap items-center gap-3">
                <button className={`${ui.button} ${ui.primary} disabled:opacity-60`} type="submit" disabled={saved || saving || !parseReviewAnswers(answers)}>
                  {saving ? "Guardando…" : "Guardar cierre"}
                </button>
                {dates.includes(date) && <button type="button" className={ui.button} disabled={saving} onClick={remove}>Eliminar cierre</button>}
                <span role="status" className="text-sm text-(--workspace-muted)">{saved ? "Cierre guardado." : ""}</span>
              </div>
            </form>
            <aside aria-labelledby="review-history" className={`${ui.panel} p-4`}>
              <h2 className={ui.panelTitle} id="review-history">Mis cierres</h2>
              {dates.length ? (
                <ul className="mt-3 max-h-80 overflow-auto">
                  {dates.map((day) => <li key={day}>
                    <button type="button" disabled={saving} aria-current={day === date ? "date" : undefined}
                      className="min-h-11 w-full rounded px-2 text-left text-sm hover:bg-(--workspace-hover) aria-[current=date]:bg-(--workspace-selection) aria-[current=date]:text-(--accent)"
                      onClick={() => onSelect(day)}>{formatDate(day)}</button>
                  </li>)}
                </ul>
              ) : <p className="mt-2 text-sm text-(--workspace-muted)">Acá vas a encontrar los cierres que guardes.</p>}
              {date !== today && <button type="button" className={`${ui.button} mt-3`} disabled={saving} onClick={() => onSelect(today)}>Volver a hoy</button>}
            </aside>
          </div>
        ) : error ? (
          <button type="button" className={ui.button} onClick={() => { setError(""); setAttempt(attempt + 1); }}>Reintentar</button>
        ) : <p role="status">Cargando el cierre…</p>}
      </div>
    </main>
  );
}
