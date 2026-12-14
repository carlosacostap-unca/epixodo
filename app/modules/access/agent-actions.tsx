import { useState } from "react";
import {
  actionLabels, areas, extraGroups, fieldActions, fieldIds, isReadOnly, operationGrants, operations,
  resourceIds, resources, workspaceModules, type AgentGrant, type ExtraAction,
} from "../../lib/access";
import ui from "../../components/workspace-screen.module.css";

const verbs = { read: "Consultar", create: "Crear", edit: "Editar", delete: "Eliminar" };
const groups = { ...workspaceModules, reminders: "Avisos del dispositivo", journal: areas.journal, companion: areas.companion };
const groupIds = Object.keys(groups) as (keyof typeof groups)[];
const row = "grid grid-cols-4 items-center sm:grid-cols-[minmax(0,1fr)_repeat(4,6rem)]";
const check = "size-4 shrink-0 accent-(--accent)";
const actionClass = "flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-(--workspace-hover)";
const normalize = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function AgentActions({ available, value, onChange }: {
  available: AgentGrant[];
  value: AgentGrant[];
  onChange: (tools: AgentGrant[]) => void;
}) {
  const [query, setQuery] = useState("");
  const search = normalize(query.trim());
  function toggle(ids: AgentGrant[], enabled: boolean) {
    onChange(available.filter((id) => ids.includes(id) ? enabled : value.includes(id)));
  }
  const sections = groupIds.map((group) => {
    const matches = (label: string) => normalize(groups[group] + " " + label).includes(search);
    const rows = resourceIds.filter((section) => resources[section][0] === group).map((section) => {
      const label = resources[section][1];
      const cells = operations.map((op) => ({
        op, ids: operationGrants(section, op).filter((id) => available.includes(id)),
      })).filter(({ ids }) => ids.length);
      return { section, label, cells };
    }).filter(({ cells, label }) => cells.length && cells.some(({ op }) => matches(verbs[op] + " " + label)));
    const extras: ExtraAction[] = group in extraGroups ? extraGroups[group as keyof typeof extraGroups] : [];
    const actions = [
      ...fieldIds.filter((id) => resources[fieldActions[id][0]][0] === group)
        .map((id) => ({ id, label: fieldActions[id][1], context: resources[fieldActions[id][0]][1] })),
      ...extras.map((id) => ({ id, label: actionLabels[id], context: "" })),
    ].filter(({ id, label, context }) => available.includes(id) && matches(label + " " + context));
    const controls: AgentGrant[][] = [
      ...rows.flatMap(({ cells }) => cells.map(({ ids }) => ids)),
      ...actions.map(({ id }) => [id]),
    ];
    const count = controls.filter((ids) => ids.some((id) => value.includes(id))).length;
    return { group, rows, actions, controls, count };
  }).filter(({ controls }) => controls.length);

  return <div className="grid min-w-0 gap-4">
    <div className="flex flex-wrap items-center gap-2">
      <input type="search" className={`${ui.control} w-full px-3 sm:w-auto sm:flex-1`} placeholder="Buscar una acción o módulo"
        aria-label="Buscar una acción o módulo" value={query} onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
      <button type="button" className={ui.button} onClick={() => onChange(available.filter(isReadOnly))}>Solo lectura</button>
      <button type="button" className={ui.button} onClick={() => onChange(available)}>Todas</button>
      <button type="button" className={ui.button} onClick={() => onChange([])}>Ninguna</button>
    </div>
    {search && <p className="text-sm text-(--workspace-muted)" role="status">
      {sections.length ? "Los tres botones se aplican a todos los módulos." : "No se encontraron acciones. Probá con otra palabra."}
    </p>}
    {!search && fieldIds.some((id) => available.includes(id)) &&
      <p className="text-sm text-(--workspace-muted)">«Crear» permite elegir los datos iniciales. «Editar» modifica los campos generales. Las acciones con casilla propia se autorizan por separado.</p>}
    {sections.map(({ group, rows, actions, controls, count }) => {
      const complete = count === controls.length;
      return <fieldset key={group} className="grid min-w-0 gap-2 border-t border-(--workspace-border) pt-3">
        <legend className="sr-only">{groups[group]}</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-3">
            <h3 className="font-semibold">{groups[group]}</h3>
            <span className="font-mono text-xs text-(--workspace-muted)">{count}/{controls.length}</span>
          </div>
          <button type="button" className="min-h-10 px-2 text-sm font-medium text-(--accent) hover:underline"
            aria-label={`${complete ? "Desmarcar" : "Marcar"} todo en ${groups[group]}`}
            onClick={() => toggle(controls.flat(), !complete)}>{complete ? "Desmarcar" : "Marcar"} {search ? "visibles" : "todo"}</button>
        </div>
        {rows.length > 0 && <div className="divide-y divide-(--workspace-border)">
          {rows.some(({ cells }) => cells.length === 4) && <div className={`${row} hidden py-2 text-center text-sm font-semibold text-(--workspace-muted) sm:grid`}>
            <span />
            {operations.map((op) => <span key={op}>{verbs[op]}</span>)}
          </div>}
          {rows.map(({ section, label, cells }) => <div key={section} className={`${row} gap-y-1 py-1`}>
            <span className="col-span-full py-2 text-sm font-medium sm:col-span-1">{label}</span>
            {cells.map(({ op, ids }) => {
              const active = ids.some((id) => value.includes(id));
              return <label key={op} className={`flex min-h-11 cursor-pointer flex-col items-center justify-center gap-1 rounded-md py-1 text-xs hover:bg-(--workspace-hover) ${active ? "bg-(--workspace-selection)" : ""}`}
                style={{ gridColumn: operations.indexOf(op) - operations.length - 1 }}>
                <span className={cells.length === 4 ? "sm:hidden" : ""}>{verbs[op]}</span>
                <input type="checkbox" className={check} aria-label={`${verbs[op]} · ${label}`}
                  checked={active} onChange={(event) => toggle(ids, event.target.checked)} />
              </label>;
            })}
          </div>)}
        </div>}
        {actions.length > 0 && <div className="grid gap-x-3 md:grid-cols-2">
          {actions.map(({ id, label }) => <label key={id} className={actionClass}>
            <input type="checkbox" className={check} checked={value.includes(id)} onChange={(event) => toggle([id], event.target.checked)} />
            {label}
          </label>)}
        </div>}
      </fieldset>;
    })}
  </div>;
}
