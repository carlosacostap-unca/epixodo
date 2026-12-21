"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocalDay } from "../../hooks/use-local-day";
import { clock, goal, phase } from "./day";
import ui from "../../components/workspace-screen.module.css";

export default function EnglishToday() {
  const date = useLocalDay();
  const [summary, setSummary] = useState<{ date: string; seconds: number; started: boolean; due: number }>();
  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/english?summary=1&date=" + date, { cache: "no-store", signal: controller.signal });
        const result = response.ok ? await response.json() : null;
        if (!controller.signal.aborted) setSummary(result ? { ...result, date } : undefined);
      } catch {
        if (!controller.signal.aborted) setSummary(undefined);
      }
    }
    void load();
    window.addEventListener("focus", load);
    return () => { controller.abort(); window.removeEventListener("focus", load); };
  }, [date]);
  if (!summary?.started || summary.date !== date) return null;
  return <section className={ui.panel + " mb-5 flex flex-wrap items-center justify-between gap-3 px-5 py-4"}>
    <div><h2 className={ui.panelTitle}>Inglés · {clock(summary.seconds)} de 15 min</h2>
      <p className="text-sm text-(--workspace-muted)">{summary.due
        ? summary.due + (summary.due === 1 ? " frase para repasar" : " frases para repasar")
        : phase(summary.seconds)}</p>
    </div>
    <Link prefetch={false} href={summary.due ? "/ingles?vista=repaso" : "/ingles"} className={ui.button}>
      {summary.due ? "Repasar ahora" : summary.seconds >= goal ? "Seguir practicando" : "Practicar inglés"}
    </Link>
  </section>;
}
