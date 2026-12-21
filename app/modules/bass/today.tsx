"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getTodayDateOnly } from "../../lib/tasks";
import ui from "../../components/workspace-screen.module.css";

export function useLocalDay() {
  const [day, setDay] = useState("");
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      setDay(getTodayDateOnly(now));
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refresh, tomorrow.getTime() - now.getTime() + 100);
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => { window.clearTimeout(timer); window.removeEventListener("focus", refresh); };
  }, []);
  return day;
}

type Summary = { started: boolean; date: string; today: number; recommendation: string; learned: number; total: number; goal: number };

export default function BassToday() {
  const date = useLocalDay();
  const [summary, setSummary] = useState<Summary>();
  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/bass?summary=1&date=" + date, { cache: "no-store", signal: controller.signal });
        const value = response.ok ? await response.json() : undefined;
        if (!controller.signal.aborted) setSummary(value);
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
    <div><h2 className={ui.panelTitle}>Bajo · {Math.floor(summary.today / 60)} de {summary.goal / 60} min</h2>
      <p className="text-sm text-(--workspace-muted)">{summary.today >= summary.goal && "Meta cumplida · "}{summary.recommendation} · {summary.learned} de {summary.total} lecciones logradas</p>
    </div>
    <Link prefetch={false} href="/bajo" className={ui.button}>Continuar práctica</Link>
  </section>;
}
