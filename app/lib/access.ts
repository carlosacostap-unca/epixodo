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
export type AccessPolicy = { areas: AccessArea[]; tools: AgentTool[] };

export function delegateAll(selected: AccessArea[]): AccessPolicy {
  return { areas: [...selected], tools: toolIds.filter((id) => selected.includes(agentTools[id].area)) };
}

export function policyFromRecord(record: Record<string, unknown>): AccessPolicy {
  const allowed = areaIds.filter((area) => record[`block_${area}`] === false);
  const selected = record.agent_tools;
  const tools = toolIds.filter((id) => Array.isArray(selected) && selected.includes(id) && allowed.includes(agentTools[id].area));
  return { areas: allowed, tools };
}

export function validPolicy(input: unknown): input is AccessPolicy {
  if (!input || typeof input !== "object" || !("areas" in input) || !("tools" in input)) return false;
  const { areas: selected, tools } = input;
  return Array.isArray(selected) && selected.every((id) => areaIds.includes(id)) &&
    Array.isArray(tools) && tools.every((id: AgentTool) => toolIds.includes(id) && selected.includes(agentTools[id].area));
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
