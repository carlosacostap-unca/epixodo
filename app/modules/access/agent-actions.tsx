import {
  agentTools, areas, moduleIds, operationGrants, operations, reminderActions, reminderIds,
  toolIds, workspaceModules, type AgentGrant,
} from "../../lib/access";
import ui from "../../components/workspace-screen.module.css";

const verbs = { read: "Consultar", create: "Crear", update: "Editar", delete: "Eliminar" };
const readOnly = new Set<AgentGrant>([
  ...moduleIds.flatMap((module) => operationGrants(module, "read")),
  "list_reviews", "read_review", "list_conversations", "reminder_status",
]);
const row = "grid grid-cols-4 items-center sm:grid-cols-[minmax(0,1fr)_repeat(4,6rem)]";
const check = "size-4 shrink-0 accent-(--accent)";

export function AgentActions({ available, value, onChange }: {
  available: AgentGrant[];
  value: AgentGrant[];
  onChange: (tools: AgentGrant[]) => void;
}) {
  function toggle(ids: AgentGrant[], enabled: boolean) {
    onChange(available.filter((id) => ids.includes(id) ? enabled : value.includes(id)));
  }
  function option(id: AgentGrant, label: string) {
    if (!available.includes(id)) return null;
    return <label key={id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 text-sm hover:bg-(--workspace-hover)">
      <input type="checkbox" className={check} checked={value.includes(id)} onChange={(event) => toggle([id], event.target.checked)} />
      {label}
    </label>;
  }
  const modules = moduleIds.filter((module) =>
    operations.some((op) => operationGrants(module, op).some((id) => available.includes(id))));
  const groups = [
    { name: "Captura y avisos", controls: [
      option("process_capture", agentTools.process_capture.label),
      ...reminderIds.map((op) => option(`reminder_${op}`, reminderActions[op] + (op === "status" ? " de los avisos" : ""))),
    ] },
    ...(["journal", "companion"] as const).map((area) => ({
      name: areas[area],
      controls: toolIds.map((id) => id !== "manage_workspace" && id !== "reminder_subscription" &&
        agentTools[id].area === area ? option(id, agentTools[id].label) : null),
    })),
  ];

  return <div className="grid min-w-0 gap-4">
    <div className="flex flex-wrap gap-2">
      <button type="button" className={ui.button} onClick={() => onChange(available.filter((id) => readOnly.has(id)))}>Solo lectura</button>
      <button type="button" className={ui.button} onClick={() => onChange(available)}>Todas</button>
      <button type="button" className={ui.button} onClick={() => onChange([])}>Ninguna</button>
    </div>
    {modules.length > 0 && <div className="divide-y divide-(--workspace-border) border-y border-(--workspace-border)">
      <div className={`${row} hidden py-3 text-center text-sm font-semibold text-(--workspace-muted) sm:grid`}>
        <span className="text-left">{areas.workspace}</span>
        {operations.map((op) => <span key={op}>{verbs[op]}</span>)}
      </div>
      {modules.map((module) => <div key={module} className={`${row} py-1`}>
        <span className="col-span-full py-2 text-sm font-medium sm:col-span-1">{workspaceModules[module]}</span>
        {operations.map((op) => {
          const ids = operationGrants(module, op).filter((id) => available.includes(id));
          const active = ids.some((id) => value.includes(id));
          return <label key={op} className={`flex min-h-11 flex-col items-center justify-center gap-1 rounded-md py-1 text-xs ${ids.length ? "cursor-pointer hover:bg-(--workspace-hover)" : "opacity-50"} ${active ? "bg-(--workspace-selection)" : ""}`}>
            <span className="sm:hidden">{verbs[op]}</span>
            {ids.length ? <input type="checkbox" className={check} aria-label={`${verbs[op]} · ${workspaceModules[module]}`}
              checked={active} onChange={(event) => toggle(ids, event.target.checked)} /> : <span aria-label="Sin permiso">—</span>}
          </label>;
        })}
      </div>)}
    </div>}
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {groups.map(({ name, controls }) => controls.some(Boolean) && <fieldset key={name} className="min-w-0">
        <legend className="mb-1 text-sm font-semibold text-(--workspace-muted)">{name}</legend>
        {controls}
      </fieldset>)}
    </div>
  </div>;
}
