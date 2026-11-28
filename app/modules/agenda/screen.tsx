"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import IdealDayView from "../../components/ideal-day-view";
import LocationsView from "../../components/locations-view";
import ViewIcon from "../../components/view-icon";
import { useWorkspace, WorkspaceLoading } from "../../components/workspace-provider";
import ui from "../../components/workspace-screen.module.css";
import { workspaceHref } from "../../lib/module-navigation";
import AgendaDatePicker from "./date-picker";
import styles from "./agenda.module.css";

const views = ["ideal-day", "locations"] as const;
type AgendaView = (typeof views)[number];
const labels = { "ideal-day": "Mi día ideal", locations: "Ubicaciones" };

export default function AgendaScreen({ view, initialDate }: { view: AgendaView; initialDate?: string }) {
  const workspace = useWorkspace();
  const [date, setDate] = useState(initialDate ?? workspace.today);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const isLocations = view === "locations";

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey || document.querySelector("dialog[open]")) return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"))) return;
      event.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  if (!workspace.isLoaded) return <WorkspaceLoading />;

  function tabHref(destination: AgendaView) {
    const href = workspaceHref(destination);
    if (date === workspace.today) return href;
    return href + (href.includes("?") ? "&" : "?") + new URLSearchParams({ fecha: date });
  }

  function dayStatus(day: string) {
    if (isLocations) {
      const entries = workspace.locationEntries.filter((entry) => entry.date === day);
      if (!entries.length) return;
      return entries.every((entry) => entry.actualLocation) ? "complete" : "pending";
    }
    const goals = workspace.idealDayGoals.filter((goal) => goal.date === day);
    if (!goals.length) return;
    return goals.every((goal) => goal.completed) ? "complete" : "pending";
  }

  return (
    <main className={`${ui.screen} ${styles.screen}`}>
      <div className={ui.frame}>
        <header className={ui.header}>
          <div className={ui.heading}>
            <h1 className={ui.title}>{labels[view]}</h1>
            <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
              <label className={`${ui.label} min-w-36 flex-1 sm:w-64`}>
                {isLocations ? "Buscar lugares y notas" : "Buscar objetivos del día"}
                <input ref={searchRef} type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-keyshortcuts="/" className={`${ui.control} w-full px-3`} />
              </label>
              {search.trim() ? <button type="button" onClick={() => { setSearch(""); searchRef.current?.focus(); }} className={ui.button}>Limpiar búsqueda</button> : null}
            </div>
          </div>
          <nav aria-label="Vistas de Agenda personal" className={ui.tabs}>
            {views.map((destination) => (
              <Link key={destination} href={tabHref(destination)} aria-current={destination === view ? "page" : undefined} className={ui.tab}>
                <ViewIcon view={destination} />
                {labels[destination]}
              </Link>
            ))}
          </nav>
        </header>
        <div className="space-y-5">
          <AgendaDatePicker date={date} today={workspace.today} onSelect={setDate} dayStatus={dayStatus} selectMonday={isLocations} />
          {isLocations ? (
            <LocationsView workspace={workspace} searchQuery={search} date={date} onSelectDate={setDate} />
          ) : (
            <IdealDayView workspace={workspace} searchQuery={search} date={date} />
          )}
        </div>
      </div>
    </main>
  );
}
