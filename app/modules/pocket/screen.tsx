"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type PointerEvent } from "react";
import { useWorkspace } from "../../components/workspace-provider";
import ViewIcon from "../../components/view-icon";
import { getTodayDateOnly } from "../../lib/tasks";
import { Epi, Sky } from "./art";
import { pocketCards, practiceCards, type PocketCard } from "./cards";
import { useCoverNavigation } from "./entry";
import Voice from "./voice";
import s from "./pocket.module.css";

type Mode = "card" | "list" | "detail" | "voice" | "dictate";

function usePractice(owner: string, day: string) {
  const [practice, setPractice] = useState<{ day: string; cards: PocketCard[] }>();
  useEffect(() => {
    if (!day) return;
    let controller: AbortController;
    async function refresh() {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      const load = async (module: string) => {
        const response = await fetch(`/api/${module}?summary=1&date=${day}`, {
          cache: "no-store", signal, headers: { "X-Workspace-Owner": owner },
        });
        if (response.ok) return response.json();
      };
      const [bass, english] = await Promise.all([load("bass").catch(() => null), load("english").catch(() => null)]);
      if (!signal.aborted) setPractice({ day, cards: practiceCards(bass, english) });
    }
    void refresh();
    window.addEventListener("focus", refresh);
    return () => { controller.abort(); window.removeEventListener("focus", refresh); };
  }, [day, owner]);
  return practice?.day === day ? practice.cards : undefined;
}

export default function PocketScreen({ owner, companion, automatic }: {
  owner: string; companion: boolean; automatic: boolean;
}) {
  useCoverNavigation(automatic ? "automatic" : "manual");
  const workspace = useWorkspace();
  const [now, setNow] = useState(0);
  const [mode, setMode] = useState<Mode>("card");
  const [selected, setSelected] = useState("");
  const [all, setAll] = useState(false);
  const [happy, setHappy] = useState(false);
  const celebration = useRef<number | undefined>(undefined);
  const press = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const suppressTap = useRef(false);

  const refresh = useEffectEvent(() => {
    if (document.hidden) return;
    setNow(Date.now());
    if (workspace.isLoaded && !workspace.isSaving && !workspace.syncPending) workspace.retrySync();
  });
  useEffect(() => {
    function tick() { setNow(Date.now()); }
    tick();
    const timer = window.setInterval(tick, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      clearTimeout(press.current);
      clearTimeout(celebration.current);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  const day = now ? getTodayDateOnly(new Date(now)) : "";
  const practice = usePractice(owner, day);
  const { tasks, subjectEvents, planning, isLoaded, syncError, syncPending } = workspace;
  const cards = useMemo(() => now && isLoaded ? pocketCards(tasks, subjectEvents, practice ?? [], now, all) : [],
    [now, isLoaded, tasks, subjectEvents, practice, all]);
  const index = Math.max(0, cards.findIndex(card => card.key === selected));
  const card = cards[index];
  const total = cards.filter(item => "task" in item).length;
  const segments = Math.min(total, 5);
  const done = cards.filter(item => "task" in item && item.done).length;
  const loading = !now || !isLoaded;
  const voice = mode === "voice" || mode === "dictate";
  const title = loading ? "Sincronizando…" : card?.title ?? (syncError ? "Revisá tu conexión" : all ? "Sin tareas" : "Tu día está libre");
  const label = syncError ? "Sin sincronizar" : syncPending ? "Guardando…" :
    card?.alert ? "¡Ahora! " + card.label : card?.label ?? "Hoy";

  function celebrate() {
    window.clearTimeout(celebration.current);
    setHappy(true);
    celebration.current = window.setTimeout(() => setHappy(false), 1100);
  }

  function advance(step: number) {
    if (cards.length) setSelected(cards[(index + cards.length + step) % cards.length].key);
    celebrate();
  }

  function toggle() {
    if (!card || !("task" in card)) return;
    setSelected(card.key);
    planning.setTaskStatus(card.task.id, card.done ? "pending" : "completed");
    if (!card.done) celebrate();
  }

  function pointerDown(event: PointerEvent<HTMLElement>) {
    suppressTap.current = false;
    if (mode !== "card" || !event.isPrimary || event.button !== 0) return;
    start.current = { x: event.clientX, y: event.clientY };
    const target = event.target as Element;
    if (target.closest("[data-epi]") && !loading) {
      press.current = window.setTimeout(() => {
        suppressTap.current = true;
        start.current = null;
        setMode("dictate");
      }, 550);
    }
  }

  function pointerEnd(event: PointerEvent<HTMLElement>) {
    clearTimeout(press.current);
    if (!start.current) return;
    const dx = event.clientX - start.current.x;
    const dy = event.clientY - start.current.y;
    start.current = null;
    if (event.type === "pointerup" && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      suppressTap.current = true;
      advance(dx < 0 ? 1 : -1);
    }
  }

  return <main className={s.stage} aria-label="Epi Pocket">
    <div className={s.screen} data-card={mode === "card"}
      onPointerDown={pointerDown} onPointerUp={pointerEnd} onPointerCancel={pointerEnd}
      onPointerMove={e => {
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clearTimeout(press.current);
      }}
      onClickCapture={e => {
        if (suppressTap.current && e.detail > 0) { e.stopPropagation(); e.preventDefault(); }
        suppressTap.current = false;
      }}>
      <Sky />
      <header className={s.top}>
        <Link href="/?inicio=1" prefetch={false} className={s.brand} aria-label="Epixodo, volver al inicio">
          <svg className={s.logo} viewBox="0 0 24 24" fill="none" stroke="#91f4d6" strokeLinecap="round" strokeWidth="3" aria-hidden="true">
            <path d="M20 7a9 9 0 1 0-1 11M4 14l16-7" />
          </svg>Epixodo
        </Link>
        <div className={s.meter} aria-hidden="true">
          {Array.from({ length: syncError ? 0 : segments }, (_, i) =>
            <i key={i} className={i < Math.floor(done * segments / total) ? s.on : undefined} />)}
        </div>
        {syncError && <span className={s.total} role="alert">Sin sincronizar</span>}
        {!syncError && total > 0 && <span className={s.total} aria-label={`${done} de ${total} tareas completadas`}>{done} de {total}</span>}
        {syncError ? <button className={s.mic} disabled={workspace.isSaving} onClick={workspace.retrySync} aria-label="Reintentar sincronización" title={syncError}>↻</button> :
          <button className={s.mic} disabled={loading} aria-label={voice ? "Cerrar voz" : "Hablar con Epi"}
            onClick={() => setMode(voice ? "card" : "voice")}>
            {voice ? "×" : <ViewIcon view="capture" className={s.icon} />}
          </button>}
      </header>
      {mode === "card" && <>
        <button className={s.friend + (happy || card?.done ? " " + s.happy : "")} data-epi=""
          aria-label="Epi, siguiente tarjeta. Mantené presionado para dictar" disabled={loading}
          onClick={() => advance(1)} onContextMenu={e => e.preventDefault()}>
          <Epi />
        </button>
        <section className={s.info} aria-live="polite">
          <div className={s.when}>{label}</div>
          <button className={s.task} disabled={!card} onClick={() => setMode("detail")}>{title}</button>
          <div className={s.actions}>
            {card && "task" in card ? <button className={s.pill + (card.done ? " " + s.undo : "")}
              onClick={toggle} aria-label={(card.done ? "Reabrir " : "Completar ") + title}>
              <svg className={s.icon} viewBox="0 0 24 24" aria-hidden="true">
                <path d={card.done ? "M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12" : "m5 12 4 4L19 6"} />
              </svg>{card.done ? "Reabrir" : "Hecha"}
            </button> : card ? <Link className={s.pill} href={card.href} prefetch={false}>Abrir ↗</Link> :
              <button className={s.pill} disabled={loading} onClick={() => setMode("voice")}>+ Tarea</button>}
            <button className={s.next} disabled={cards.length < 2} aria-label="Siguiente tarjeta" onClick={() => advance(1)}>
              <svg className={s.icon} viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>
            </button>
          </div>
        </section>
      </>}
      {mode === "list" && <section className={s.items} aria-label="Lista de Epi Pocket">
        {syncError && <p>{syncPending && "Hay cambios pendientes. "}{syncError}</p>}
        <div className={s.controls}>
          <button aria-pressed={!all} onClick={() => setAll(false)}>Hoy</button>
          <button aria-pressed={all} onClick={() => setAll(true)}>Todas</button>
          <button onClick={() => setMode("voice")}>+ Tarea</button>
        </div>
        {!cards.length && <p>{title}</p>}
        {cards.map(item => <button className={s.row} key={item.key}
          onClick={() => { setSelected(item.key); setMode("card"); }}>
          <span className={s.dot} data-done={item.done}>{item.done ? "✓" : "task" in item ? "" : "↗"}</span>
          <span className={item.done ? s.checked : undefined}>{item.title}</span>
          <small>{item.label}</small>
        </button>)}
        <Link className={s.row} href="/recordatorios" prefetch={false}>Configurar avisos ↗</Link>
      </section>}
      {mode === "detail" && <section className={s.items} aria-label="Detalle">
        <strong>{title}</strong>
        <p>{label}</p>
        {card && "task" in card && <>
          {card.task.venceEl && <p>Vence el {card.task.venceEl.split("-").reverse().join("/")}</p>}
          <p>{card.task.notes}</p>
        </>}
        <button className={s.row} onClick={() => setMode("voice")}>Voz y lectura ↗</button>
      </section>}
      {voice && <Voice owner={owner} companion={companion} listen={mode === "dictate"}
        reading={card ? `${card.label}. ${card.title}.` : title}
        onAdd={value => {
          planning.addReviewedTask({ title: value, hacerEl: day });
          setAll(false);
          setSelected("");
          setMode("list");
        }} />}
      <button className={s.menu} disabled={loading} onClick={() => setMode(mode === "card" ? "list" : "card")}>
        <svg className={s.icon} viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4 6h.2M4 12h.2M4 18h.2"/></svg>
        {mode === "card" ? "Lista" : "Volver"}
      </button>
    </div>
  </main>;
}
