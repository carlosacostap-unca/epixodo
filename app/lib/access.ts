import type { WorkspaceData } from "./tasks";

export const areas = {
  workspace: "Espacio personal",
  journal: "Cierre del día",
  companion: "Compañía",
} as const;
export type AccessArea = keyof typeof areas;
export const areaIds = Object.keys(areas) as AccessArea[];

export const agentTools = {
  list_tasks: { area: "workspace", label: "Consultar tareas" },
  create_task: { area: "workspace", label: "Crear tareas" },
  read_finances: { area: "workspace", label: "Consultar finanzas" },
  read_agenda: { area: "workspace", label: "Consultar agenda y ubicaciones" },
  read_nutrition: { area: "workspace", label: "Consultar nutrición" },
  list_expectations: { area: "workspace", label: "Consultar esperas" },
  read_review: { area: "journal", label: "Leer cierres del día" },
  save_review: { area: "journal", label: "Guardar cierres del día" },
  list_conversations: { area: "companion", label: "Consultar conversaciones" },
  manage_workspace: { area: "workspace", label: "Consultar, crear, editar y eliminar datos del espacio personal" },
  process_capture: { area: "workspace", label: "Procesar capturas de texto o audio con IA" },
  reminder_subscription: { area: "workspace", label: "Gestionar avisos en un dispositivo autorizado" },
  list_reviews: { area: "journal", label: "Consultar el historial de cierres" },
  delete_review: { area: "journal", label: "Eliminar cierres del día" },
  send_message: { area: "companion", label: "Iniciar o continuar conversaciones con la IA" },
  rename_conversation: { area: "companion", label: "Renombrar conversaciones" },
  delete_conversation: { area: "companion", label: "Eliminar conversaciones" },
} as const;
export type AgentTool = keyof typeof agentTools;
export const toolIds = Object.keys(agentTools) as AgentTool[];

export const workspaceModules = {
  tasks: "Tareas y bandeja",
  planning: "Asuntos, fases, entregables y eventos",
  agenda: "Agenda y ubicaciones",
  expectations: "Esperas",
  finances: "Finanzas",
  nutrition: "Nutrición",
} as const;
export type WorkspaceModule = keyof typeof workspaceModules;
export const moduleIds = Object.keys(workspaceModules) as WorkspaceModule[];
export const sectionModule = {
  tasks: "tasks", subjects: "planning", phases: "planning", deliverables: "planning", subjectEvents: "planning",
  idealDayGoals: "agenda", locationEntries: "agenda", expectations: "expectations",
  financeAccounts: "finances", financeEntries: "finances", financeDuePayments: "finances",
  nutritionProfile: "nutrition", nutritionFoods: "nutrition", nutritionRecipes: "nutrition",
  nutritionPlanItems: "nutrition", nutritionIntakeEntries: "nutrition", nutritionHydrationEntries: "nutrition",
  nutritionShoppingLists: "nutrition",
} satisfies Record<keyof WorkspaceData, WorkspaceModule>;
export const operations = ["read", "create", "update", "delete"] as const;
export type Operation = typeof operations[number];
export const reminderActions = { status: "Consultar estado", register: "Activar avisos", unregister: "Desactivar avisos" };
export const reminderIds = Object.keys(reminderActions) as (keyof typeof reminderActions)[];
const workspaceGrants = moduleIds.flatMap((module) => operations.map((op) => `${module}_${op}` as const));
const reminderGrants = reminderIds.map((op) => `reminder_${op}` as const);
const directTools = toolIds.filter((id) => id !== "manage_workspace" && id !== "reminder_subscription");
export const grantIds = [...directTools, ...workspaceGrants, ...reminderGrants];
export type AgentGrant = typeof grantIds[number];
export type AccessPolicy = { areas: AccessArea[]; tools: AgentGrant[] };

export function grantArea(id: AgentGrant): AccessArea {
  return id in agentTools ? agentTools[id as AgentTool].area : "workspace";
}

// A shortcut and the corresponding manage_workspace operation share one control.
// Keep their grants distinct so older, shortcut-only accounts retain their limits.
const shortcuts: Partial<Record<typeof workspaceGrants[number], AgentGrant>> = {
  tasks_read: "list_tasks", tasks_create: "create_task", finances_read: "read_finances",
  agenda_read: "read_agenda", nutrition_read: "read_nutrition", expectations_read: "list_expectations",
};
export function operationGrants(module: WorkspaceModule, op: Operation): AgentGrant[] {
  const id = `${module}_${op}` as const;
  const shortcut = shortcuts[id];
  return shortcut ? [id, shortcut] : [id];
}

export function registeredTools(grants: AgentGrant[]) {
  return toolIds.filter((id) => {
    if (id === "manage_workspace") return workspaceGrants.some((grant) => grants.includes(grant));
    if (id === "reminder_subscription") return reminderGrants.some((grant) => grants.includes(grant));
    return grants.includes(id);
  });
}

export function selectedGrants(policy: AccessPolicy, selection: unknown): AgentGrant[] {
  // Null is an existing account that has never customized its agent. [] explicitly pauses it.
  if (selection == null) return policy.tools;
  return policy.tools.filter((id) => Array.isArray(selection) && selection.includes(id));
}

export function delegateAll(selected: AccessArea[]): AccessPolicy {
  return { areas: [...selected], tools: grantIds.filter((id) => selected.includes(grantArea(id))) };
}

export function policyFromRecord(record: Record<string, unknown>): AccessPolicy {
  const allowed = areaIds.filter((area) => record[`block_${area}`] === false);
  const selected = new Set(Array.isArray(record.agent_tools) ? record.agent_tools : []);
  if (selected.has("manage_workspace")) workspaceGrants.forEach((id) => selected.add(id));
  if (selected.has("reminder_subscription")) reminderGrants.forEach((id) => selected.add(id));
  const tools = grantIds.filter((id) => selected.has(id) && allowed.includes(grantArea(id)));
  return { areas: allowed, tools };
}

export function validPolicy(input: unknown): input is AccessPolicy {
  if (!input || typeof input !== "object" || !("areas" in input) || !("tools" in input)) return false;
  const { areas: selected, tools } = input;
  return Array.isArray(selected) && selected.every((id) => areaIds.includes(id)) &&
    Array.isArray(tools) && tools.length === new Set(tools).size &&
    tools.every((id: AgentGrant) => grantIds.includes(id) && selected.includes(grantArea(id)));
}

export function policyFields(policy: AccessPolicy) {
  return { ...Object.fromEntries(areaIds.map((area) => [`block_${area}`, !policy.areas.includes(area)])), agent_tools: policy.tools };
}

export function destinationArea(id: string): AccessArea {
  if (id === "compania") return "companion";
  if (id === "cierre-del-dia") return "journal";
  return "workspace";
}

export function forbidden() {
  return Response.json({ error: "Tu cuenta no tiene permiso para esta operación." }, { status: 403 });
}
