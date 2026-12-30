"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { destinations } from "../lib/module-navigation";
import { destinationArea, type AccessArea } from "../lib/access";
import LogoutButton from "./logout-button";
import AccountViewSwitcher from "./account-view-switcher";
import type { AccountView } from "../lib/auth-core";
import { useWorkspaceMemory } from "./workspace-provider";

export default function WorkspaceNavigation({ areas, view, switchOwner }: { areas: AccessArea[]; view: AccountView; switchOwner?: string }) {
  const admin = view === "admin";
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const memory = useWorkspaceMemory();
  const [links, setLinks] = useState<Record<string, string>>({});
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const active = destinations.find(({ id }) => pathname === `/${id}`);
  const currentUrl = search ? `${pathname}?${search}` : pathname;

  useEffect(() => {
    if (active) memory.set(`navigation:${active.id}`, currentUrl);
  }, [active, currentUrl, memory]);

  if (pathname === "/pocket") return null;

  return (
    <header className="sticky top-0 z-40 border-b border-[#294348] bg-[#101e23] text-[#e4f3ed]">
      <nav aria-label="Navegación de Epixodo" className="mx-auto grid min-h-16 max-w-[1500px] grid-cols-[minmax(0,1fr)_auto] items-center justify-between gap-x-3 px-4 sm:px-7 md:flex">
        <Link href="/" aria-label="Epixodo, Inicio" aria-current={pathname === "/" ? "page" : undefined} className="inline-flex min-h-11 items-center gap-2.5 rounded-sm text-base font-bold tracking-tight">
          <span aria-hidden="true" className="grid size-7 place-items-center rounded bg-[#bcefd9] font-mono text-sm text-[#102721]">E</span>
          Epixodo
        </Link>
        <div className="flex items-center gap-3 md:order-2">
          <button
            type="button"
            onClick={() => {
              setLinks(Object.fromEntries(destinations.map(({ id }) => [id, String(memory.get(`navigation:${id}`) ?? `/${id}`)])));
              dialog.current?.showModal();
            }}
            aria-haspopup="dialog"
            aria-label={active ? `Módulos · ${active.label}` : "Módulos"}
            className="inline-flex min-h-11 items-center gap-2 border border-[#3c565b] px-3 text-sm font-semibold hover:bg-[#22353b]"
          >
            {pathname === "/usuarios" ? (admin ? "Usuarios y agentes" : "Mi agente MCP") : active?.label ?? "Módulos"} <span aria-hidden="true" className="text-[#bcefd9]">▾</span>
          </button>
          <div className="hidden sm:block"><LogoutButton /></div>
        </div>
        {switchOwner && <AccountViewSwitcher owner={switchOwner} view={view} />}
      </nav>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="module-switcher m-auto w-[calc(100%-2rem)] max-w-sm max-h-[min(38rem,calc(100dvh-2rem))] overflow-y-auto rounded-xl border border-[#50706e] bg-[#13252a] p-4 text-[#e4f3ed] shadow-2xl backdrop:bg-[#060e12]/75"
      >
        <div className="mb-2 flex items-center justify-between gap-3 border-b border-[#365258] pb-2">
          <h2 id={titleId} className="pl-2 text-lg font-bold">Módulos</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Cerrar selector de módulos" className="grid size-11 place-items-center text-xl hover:bg-[#22383d]">×</button>
        </div>
        <nav aria-label="Destinos">
          <ul className="grid gap-0.5">
            {[{ id: "", label: "Inicio" }, ...destinations.filter(({id}) => areas.includes(destinationArea(id))), { id: "usuarios", label: admin ? "Usuarios y agentes" : "Mi agente MCP" }].map(({ id, label }) => (
              <li key={id}>
                <Link
                  href={links[id] ?? `/${id}`}
                  prefetch={false}
                  aria-current={pathname === (id ? `/${id}` : "/") ? "page" : undefined}
                  onClick={() => dialog.current?.close()}
                  className="flex min-h-11 items-center justify-between rounded px-3 text-sm font-semibold hover:bg-[#22383d] aria-[current=page]:bg-[#294641] aria-[current=page]:text-[#c4f6e0]"
                >
                  {label}<span aria-hidden="true">↗</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {areas.includes("workspace") && <Link
          href="/recordatorios"
          prefetch={false}
          aria-current={pathname === "/recordatorios" ? "page" : undefined}
          onClick={() => dialog.current?.close()}
          className="mt-2 flex min-h-11 items-center justify-between border-t border-[#365258] px-3 text-sm font-semibold hover:bg-[#22383d] aria-[current=page]:text-[#c4f6e0]"
        >
          Recordatorios <span aria-hidden="true">↗</span>
        </Link>}
        <div className="mt-3 border-t border-[#365258] pt-3 sm:hidden"><LogoutButton /></div>
      </dialog>
    </header>
  );
}
