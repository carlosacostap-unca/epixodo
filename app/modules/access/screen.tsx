"use client";

import { useState, type FormEvent } from "react";
import { useBrowserValue } from "../../hooks/use-browser-value";
import { useRouter } from "next/navigation";
import { areaIds, areas, delegateAll, grantArea, type AccessArea, type AccessPolicy } from "../../lib/access";
import { AgentActions } from "./agent-actions";
import type { Account } from "../../lib/access-store";
import type { AuthenticatedUser, SessionUser } from "../../lib/auth-core";
import ui from "../../components/workspace-screen.module.css";

const muted = "text-sm leading-relaxed text-(--workspace-muted)";
const panel = `${ui.panel} grid content-start gap-5 p-4 sm:p-6`;
const saveBar = "sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t border-(--workspace-border) bg-(--workspace-surface) py-3";
const emptyPolicy: AccessPolicy = { areas: [], tools: [] };

export function AccessScreen({ user, accounts, hasKey }: { user: SessionUser; accounts: Account[]; hasKey: boolean }) {
  const [personal, setPersonal] = useState(user.view !== "admin");
  const [selected, select] = useState(user.id);
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const current = accounts.find((entry) => entry.id === selected);
  const [notice, setNotice] = useState("");
  return <main className={ui.screen}><div className="mx-auto grid max-w-5xl gap-5">
    <header className={`${ui.header} ${user.view === "admin" ? "" : "pb-4"}`}>
      <h1 className={ui.title}>{user.view === "admin" ? "Usuarios y agentes" : "Mi agente MCP"}</h1>
      {user.view === "admin" && <div className={ui.tabs} role="group" aria-label="Configuración de acceso">
        <button className={ui.tab} aria-pressed={!personal} onClick={() => setPersonal(false)}>Cuentas</button>
        <button className={ui.tab} aria-pressed={personal} onClick={() => setPersonal(true)}>Mi agente MCP</button>
      </div>}
    </header>
    {user.view === "admin" && <section className={panel} hidden={personal}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="grid min-w-0 basis-full gap-2 font-semibold sm:flex-1">Cuenta
          <select className={ui.control} value={creating ? "" : selected} onChange={(event) => {
            setCreating(false); select(event.target.value); setNotice("");
          }}>
            {creating && <option value="" disabled>Nueva cuenta</option>}
            {accounts.map((entry) => <option key={entry.id} value={entry.id}>{entry.name ? entry.name + " · " : ""}{entry.email}</option>)}
          </select>
        </label>
        <button className={ui.button} disabled={creating} onClick={() => {setCreating(true); setNotice("");}}>Crear cuenta</button>
      </div>
      {(creating || current) && <PolicyEditor key={creating ? "new" : selected + JSON.stringify(current?.policy)} current={creating ? undefined : current}
        onSave={(saved) => { setCreating(false); select(saved.id); setNotice(creating ? "Cuenta creada." : "Permisos guardados."); router.refresh(); }}
        onCancel={() => setCreating(false)} />}
      {notice && <p role="status">{notice}</p>}
    </section>}
    <div className="grid min-w-0 gap-5" hidden={!personal}>
      <PersonalActions key={JSON.stringify([user.policy.tools, user.agentSelection])} user={user} />
      <Credential user={user} hasKey={hasKey} />
    </div>
  </div></main>;
}

function PolicyEditor({ current, onSave, onCancel }: { current?: Account; onSave: (account: Account) => void; onCancel: () => void }) {
  const [policy, setPolicy] = useState(current?.policy ?? emptyPolicy);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function toggleArea(area: AccessArea, checked: boolean) {
    setPolicy((old) => ({
      areas: checked ? [...old.areas, area] : old.areas.filter((item) => item !== area),
      tools: checked ? old.tools : old.tools.filter((id) => grantArea(id) !== area),
    }));
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/users", { method: current ? "PATCH" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, id: current?.id, policy }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onSave(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar.");
    } finally { setBusy(false); }
  }
  return <form onSubmit={save}><fieldset disabled={busy} className="grid gap-5">
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="grid gap-1">Nombre<input className={ui.control} name="name" defaultValue={current?.name} maxLength={150} autoComplete="off" /></label>
      {!current && <>
        <label className="grid gap-1">Email<input className={ui.control} name="email" required type="email" autoComplete="off" /></label>
        <label className="grid gap-1">Contraseña inicial<input className={ui.control} type="password" name="password" minLength={8} maxLength={72} required autoComplete="new-password" /></label>
      </>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className={ui.panelTitle}>Áreas de la cuenta</h2>
      <button type="button" className={ui.button} onClick={() => setPolicy(delegateAll(areaIds))}>Habilitar todas las áreas y acciones</button>
    </div>
    <div className="flex flex-wrap gap-x-6 gap-y-2">
      {areaIds.map((area) => <label key={area} className="flex items-center gap-2 py-2 font-semibold">
        <input type="checkbox" className="size-4 accent-(--accent)" checked={policy.areas.includes(area)}
          onChange={(e) => toggleArea(area, e.target.checked)} />{areas[area]}</label>)}
    </div>
    <div><h2 className={ui.panelTitle}>Acciones autorizadas para el agente MCP</h2>
      <p className={muted}>{policy.areas.length ? "El titular puede limitar estas acciones en Mi agente MCP." : "Habilitá un área para elegir las acciones del agente."}</p></div>
    {policy.areas.length > 0 && <AgentActions available={delegateAll(policy.areas).tools} value={policy.tools}
      onChange={(tools) => setPolicy({ ...policy, tools })} />}
    {error && <p role="alert">{error}</p>}
    <div className={saveBar}><button className={`${ui.button} ${ui.primary}`}>{busy ? "Guardando…" : current ? "Guardar permisos" : "Crear usuario"}</button>
      {!current && <button className={ui.button} type="button" onClick={onCancel}>Cancelar</button>}</div>
  </fieldset></form>;
}

function PersonalActions({ user }: { user: AuthenticatedUser }) {
  const router = useRouter();
  const available = user.admin ? delegateAll(user.policy.areas).tools : user.policy.tools;
  const [tools, setTools] = useState(user.agentSelection);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(user.agentSelection);
  const changed = tools.length !== saved.length || tools.some((id) => !saved.includes(id));
  async function save() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/agent-key", { method: "PATCH", body: JSON.stringify({ tools }),
        headers: { "Content-Type": "application/json", "X-Workspace-Owner": user.id } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setSaved(result.tools);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudieron guardar las acciones.");
    } finally { setBusy(false); }
  }
  return <section className={panel} aria-label="Acciones de mi agente">
    <div><h2 className={ui.panelTitle}>Acciones de mi agente</h2>
      <p className={muted}>{user.email}</p></div>
    {available.length ? <fieldset disabled={busy} className="grid min-w-0 gap-4">
      <p className={muted}>{user.admin ? "Podés autorizar cualquier acción de tus áreas desde acá." : "Podés elegir entre las acciones autorizadas para tu cuenta."} Los cambios se aplican en la próxima solicitud con la misma clave.</p>
      <AgentActions available={available} value={tools} onChange={(next) => { setTools(next); setError(""); }} />
      <div className={saveBar}>
        <button className={`${ui.button} ${ui.primary}`} disabled={!changed} onClick={save}>{busy ? "Guardando…" : "Guardar acciones"}</button>
        {changed && <button className={ui.button} onClick={() => { setTools(saved); setError(""); }}>Descartar cambios</button>}
        <span className={muted} role="status">{changed ? tools.length ? "Cambios sin guardar" : "Al guardar, tu agente quedará en pausa." : saved.length ? "Acciones guardadas" : "Agente en pausa"}</span>
      </div>
      {error && <p role="alert">{error}</p>}
    </fieldset> : <p className={muted}>Tu cuenta todavía no tiene acciones autorizadas. Pedile a quien administra las cuentas que las habilite.</p>}
  </section>;
}

function Credential({ user, hasKey }: { user: AuthenticatedUser; hasKey: boolean }) {
  const [active, setActive] = useState(hasKey);
  const [token, setToken] = useState("");
  const url = useBrowserValue(() => new URL("/api/mcp", window.location.origin).href, "/api/mcp");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function change(method: "POST" | "DELETE") {
    if (active && !window.confirm(method === "POST" ? "¿Reemplazar la clave actual? El agente necesitará la nueva clave." : "¿Revocar la clave y desconectar el agente?")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/agent-key", { method, headers: { "Content-Type": "application/json", "X-Workspace-Owner": user.id } });
      if (!response.ok) throw new Error((await response.json()).error);
      setToken(method === "POST" ? (await response.json()).token : "");
      setActive(method === "POST");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo actualizar la clave."); }
    finally { setBusy(false); }
  }
  return <section className={panel} aria-label="Conexión de mi agente">
    <div><h2 className={ui.panelTitle}>Conectar mi agente</h2><p className={muted}>{user.email}</p></div>
    <label className="grid gap-1 text-sm">URL del servidor MCP<input className={`${ui.control} font-mono`} readOnly value={url} onFocus={(e) => e.target.select()} /></label>
    <p className={muted}>En tu cliente MCP elegí HTTP y enviá tu clave en el encabezado <code>Authorization: Bearer &lt;clave&gt;</code>.</p>
    <div className="flex flex-wrap items-center gap-3"><span role="status">{active ? "Clave activa" : "Sin clave"}</span>
      <button className={ui.button} disabled={busy || !user.agentSelection.length} onClick={() => change("POST")}>{active ? "Reemplazar clave" : "Generar clave"}</button>
      {active && <button className={ui.button} disabled={busy} onClick={() => change("DELETE")}>Revocar clave</button>}</div>
    {token && <label className="grid gap-2">Copiá tu clave ahora. Se muestra una sola vez.
      <input className={`${ui.control} font-mono`} value={token} readOnly autoComplete="off" spellCheck={false} onFocus={(e) => e.target.select()} /></label>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
