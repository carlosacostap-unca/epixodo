"use client";

import { useState, type FormEvent } from "react";
import { useBrowserValue } from "../../hooks/use-browser-value";
import { useRouter } from "next/navigation";
import { agentTools, areaIds, areas, delegateAll, toolIds, type AccessArea, type AccessPolicy, type AgentTool } from "../../lib/access";
import type { Account } from "../../lib/access-store";
import type { AuthenticatedUser, SessionUser } from "../../lib/auth-core";
import ui from "../../components/workspace-screen.module.css";

const muted = "text-sm leading-relaxed text-(--workspace-muted)";
const panel = `${ui.panel} grid content-start gap-5 p-4 sm:p-6`;
const emptyPolicy: AccessPolicy = { areas: [], tools: [] };

export function AccessScreen({ user, accounts, hasKey }: { user: SessionUser; accounts: Account[]; hasKey: boolean }) {
  const [selected, select] = useState(user.id);
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const current = accounts.find((entry) => entry.id === selected);
  const [notice, setNotice] = useState("");
  return <main className={ui.screen}><div className="mx-auto grid max-w-5xl gap-5">
    <header className={`${ui.header} pb-4`}><h1 className={ui.title}>{user.view === "admin" ? "Usuarios y agentes" : "Mi agente MCP"}</h1></header>
    {user.view === "admin" && <section className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="grid min-w-0 flex-1 gap-2 font-semibold">Cuenta
          <select className={ui.control} value={creating ? "" : selected} onChange={(event) => {
            setCreating(false); select(event.target.value); setNotice("");
          }}>
            {creating && <option value="" disabled>Nueva cuenta</option>}
            {accounts.map((entry) => <option key={entry.id} value={entry.id}>{entry.name ? entry.name + " · " : ""}{entry.email}</option>)}
          </select>
        </label>
        <button className={ui.button} disabled={creating} onClick={() => {setCreating(true); setNotice("");}}>Crear cuenta</button>
      </div>
      {(creating || current) && <PolicyEditor key={creating ? "new" : selected} current={creating ? undefined : current}
        onSave={(saved) => { setCreating(false); select(saved.id); setNotice(creating ? "Cuenta creada." : "Permisos guardados."); router.refresh(); }}
        onCancel={() => setCreating(false)} />}
      {notice && <p role="status">{notice}</p>}
    </section>}
    <Credential user={user} hasKey={hasKey} />
  </div></main>;
}

function PolicyEditor({ current, onSave, onCancel }: { current?: Account; onSave: (account: Account) => void; onCancel: () => void }) {
  const [policy, setPolicy] = useState(current?.policy ?? emptyPolicy);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function toggleArea(area: AccessArea, checked: boolean) {
    setPolicy((old) => ({
      areas: checked ? [...old.areas, area] : old.areas.filter((item) => item !== area),
      tools: checked ? old.tools : old.tools.filter((id) => agentTools[id].area !== area),
    }));
  }
  function toggleTool(id: AgentTool, checked: boolean) {
    setPolicy((old) => ({ ...old, tools: checked ? [...old.tools, id] : old.tools.filter((tool) => tool !== id) }));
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
    <div><h2 className={ui.panelTitle}>Permisos de la cuenta y su agente</h2>
      <p className={muted}>Habilitá las áreas del usuario y elegí qué acciones puede delegar.</p></div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={ui.button} onClick={() => setPolicy(delegateAll(areaIds))}>Habilitar acceso personal completo</button>
      <button type="button" className={ui.button} disabled={!policy.areas.length} onClick={() => setPolicy(delegateAll(policy.areas))}>Delegar todas las áreas habilitadas</button>
    </div>
    <div className="divide-y divide-(--workspace-border) border-y border-(--workspace-border)">
      {areaIds.map((area) => {
        const allowed = policy.areas.includes(area);
        return <div key={area} className="grid gap-2 py-3 sm:grid-cols-[minmax(10rem,1fr)_2fr] sm:gap-6">
          <div><label className="flex items-center gap-2 py-2 font-semibold">
            <input type="checkbox" checked={allowed} onChange={(e) => toggleArea(area, e.target.checked)} />{areas[area]}</label>
            {area === "workspace" && <p className={muted}>Captura, planificación, agenda, esperas, finanzas, nutrición y recordatorios.</p>}</div>
          <fieldset disabled={!allowed} className="grid border-l-2 border-(--workspace-border) pl-4 disabled:opacity-50">
            <legend className="sr-only">Acciones del agente en {areas[area]}</legend>
            {toolIds.filter((id) => agentTools[id].area === area).map((id) => <label key={id} className="flex items-center gap-2 py-1.5 text-sm">
              <input type="checkbox" checked={policy.tools.includes(id)} onChange={(e) => toggleTool(id, e.target.checked)} />{agentTools[id].label}</label>)}
          </fieldset>
        </div>;
      })}
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="flex gap-2"><button className={`${ui.button} ${ui.primary}`}>{busy ? "Guardando…" : current ? "Guardar permisos" : "Crear usuario"}</button>
      {!current && <button className={ui.button} type="button" onClick={onCancel}>Cancelar</button>}</div>
  </fieldset></form>;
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
    <p className={muted}>{user.policy.tools.length ? "Herramientas habilitadas · " + user.policy.tools.map((id) => agentTools[id].label).join(", ") : "Tu agente todavía no tiene herramientas habilitadas."}</p>
    <label className="grid gap-1 text-sm">URL del servidor MCP<input className={`${ui.control} font-mono`} readOnly value={url} onFocus={(e) => e.target.select()} /></label>
    <p className={muted}>En tu cliente MCP elegí HTTP y enviá tu clave en el encabezado <code>Authorization: Bearer &lt;clave&gt;</code>.</p>
    <div className="flex flex-wrap items-center gap-3"><span role="status">{active ? "Clave activa" : "Sin clave"}</span>
      <button className={ui.button} disabled={busy || !user.policy.tools.length} onClick={() => change("POST")}>{active ? "Reemplazar clave" : "Generar clave"}</button>
      {active && <button className={ui.button} disabled={busy} onClick={() => change("DELETE")}>Revocar clave</button>}</div>
    {token && <label className="grid gap-2">Copiá tu clave ahora. Se muestra una sola vez.
      <input className={`${ui.control} font-mono`} value={token} readOnly autoComplete="off" spellCheck={false} onFocus={(e) => e.target.select()} /></label>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
