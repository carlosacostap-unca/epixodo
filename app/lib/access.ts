import type { WorkspaceData } from "./tasks";

export const areas = {
  workspace: "Espacio personal",
  journal: "Cierre del día",
  companion: "Compañía",
} as const;
export type AccessArea = keyof typeof areas;
export const areaIds = Object.keys(areas) as AccessArea[];

export const agentTools = {
  convert_capture: { area: "workspace", label: "Convertir una captura en el registro sugerido y quitarla de la bandeja" },
  payment_expense: { area: "workspace", label: "Registrar el egreso de un pago realizado" },
  copy_goals: { area: "workspace", label: "Reutilizar objetivos en otro día" },
  copy_meal: { area: "workspace", label: "Copiar una comida a otra fecha" },
  consume_meal: { area: "workspace", label: "Registrar el consumo de una comida planificada" },
  generate_shopping: { area: "workspace", label: "Generar una lista de compras desde el plan" },
  finance_summary: { area: "workspace", label: "Consultar saldos y totales mensuales por moneda" },
  nutrition_summary: { area: "workspace", label: "Consultar el resumen nutricional diario" },
  task_view_preferences: { area: "workspace", label: "Preferencias de la vista de tareas" },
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
  planning: "Planificación",
  agenda: "Agenda",
  expectations: "Esperas",
  finances: "Finanzas",
  nutrition: "Nutrición",
} as const;
export type WorkspaceModule = keyof typeof workspaceModules;
export const moduleIds = Object.keys(workspaceModules) as WorkspaceModule[];
export type Section = keyof WorkspaceData;

export const resources = {
  tasks: ["tasks", "Tareas y subtareas"],
  subjects: ["planning", "Asuntos"],
  phases: ["planning", "Fases"],
  deliverables: ["planning", "Entregables"],
  subjectEvents: ["planning", "Eventos, hitos y vencimientos"],
  idealDayGoals: ["agenda", "Objetivos del día ideal"],
  locationEntries: ["agenda", "Ubicaciones y horarios"],
  expectations: ["expectations", "Esperas"],
  financeAccounts: ["finances", "Cuentas y saldos iniciales"],
  financeEntries: ["finances", "Ingresos y egresos"],
  financeDuePayments: ["finances", "Pagos pendientes"],
  nutritionProfile: ["nutrition", "Perfil y metas nutricionales"],
  nutritionFoods: ["nutrition", "Alimentos"],
  nutritionRecipes: ["nutrition", "Recetas e ingredientes"],
  nutritionPlanItems: ["nutrition", "Comidas planificadas"],
  nutritionIntakeEntries: ["nutrition", "Consumos"],
  nutritionHydrationEntries: ["nutrition", "Hidratación"],
  nutritionShoppingLists: ["nutrition", "Listas de compras"],
} as const satisfies Record<Section, [WorkspaceModule, string]>;
export const resourceIds = Object.keys(resources) as Section[];
export const operations = ["read", "create", "edit", "delete"] as const;
export type Operation = typeof operations[number];

// These fields have their own permissions when editing an existing record.
export const fieldActions = {
  task_status: ["tasks", "Completar, reabrir y cambiar el estado de tareas. Con consulta, también recordar la vista", ["status", "completedAt"]],
  task_priority: ["tasks", "Cambiar la prioridad", ["priority"]],
  task_schedule: ["tasks", "Programar tareas y cambiar vencimientos", ["hacerEl", "venceEl"]],
  task_assignment: ["tasks", "Vincular tareas con asuntos, fases y entregables", ["subjectIds", "phaseId", "deliverableId"]],
  task_parent: ["tasks", "Mover subtareas", ["parentTaskId"]],
  task_reminder: ["tasks", "Configurar recordatorios de tareas", ["reminder"]],
  task_inbox: ["tasks", "Revisar capturas y actualizar sugerencias", ["inboxReviewed", "aiSuggestion"]],
  subject_horizon: ["subjects", "Cambiar el horizonte de un asunto", ["horizon"]],
  subject_parent: ["subjects", "Reorganizar la jerarquía de asuntos", ["parentSubjectId"]],
  phase_order: ["phases", "Reordenar fases", ["order"]],
  phase_dates: ["phases", "Cambiar fechas previstas y reales de fases", ["plannedStart", "plannedEnd", "executedStart", "executedEnd"]],
  event_reminder: ["subjectEvents", "Configurar recordatorios de eventos", ["reminder"]],
  expectation_status: ["expectations", "Resolver o reabrir esperas", ["status", "resolvedAt"]],
  expectation_reminder: ["expectations", "Configurar recordatorios de esperas", ["reminder"]],
  goal_status: ["idealDayGoals", "Completar y reabrir objetivos", ["completed"]],
  location_actual: ["locationEntries", "Registrar la ubicación real", ["actualLocation"]],
  account_balance: ["financeAccounts", "Cambiar el saldo inicial", ["openingBalanceMinor"]],
  payment_status: ["financeDuePayments", "Marcar pagos como pagados o pendientes", ["status", "paidAt"]],
  payment_reminder: ["financeDuePayments", "Configurar recordatorios de pagos", ["reminder"]],
  recipe_ingredients: ["nutritionRecipes", "Cambiar ingredientes de recetas", ["ingredients"]],
} as const satisfies Record<string, [Section, string, readonly string[]]>;
export const fieldIds = Object.keys(fieldActions) as (keyof typeof fieldActions)[];
export function editGrant(section: Section, field: string) {
  return fieldIds.find((id) => fieldActions[id][0] === section &&
    fieldActions[id][2].some((name) => name === field)) ?? `${section}_edit` as const;
}

export const actionLabels = {
  convert_capture: agentTools.convert_capture.label, payment_expense: agentTools.payment_expense.label,
  shopping_add: "Agregar productos a una lista", shopping_edit: "Editar productos de una lista",
  shopping_check: "Marcar o desmarcar productos comprados", shopping_remove: "Quitar productos de una lista",
  capture_text: "Procesar texto con IA", capture_audio: "Transcribir y procesar audio con IA",
  reminder_status: "Consultar el estado de los avisos", reminder_register: "Activar avisos", reminder_unregister: "Desactivar avisos",
  list_reviews: "Consultar el historial", read_review: "Leer un cierre", create_review: "Crear cierres",
  edit_review: "Editar cierres", delete_review: "Eliminar cierres",
  conversation_list: "Listar conversaciones", conversation_read: "Leer mensajes",
  conversation_start: "Iniciar conversaciones", conversation_reply: "Continuar conversaciones",
  rename_conversation: "Renombrar conversaciones", delete_conversation: "Eliminar conversaciones",
  copy_goals: agentTools.copy_goals.label, copy_meal: agentTools.copy_meal.label,
  consume_meal: agentTools.consume_meal.label, generate_shopping: agentTools.generate_shopping.label,
  finance_summary: agentTools.finance_summary.label, nutrition_summary: agentTools.nutrition_summary.label,
};
export type ExtraAction = keyof typeof actionLabels;
export const extraGroups = {
  tasks: ["capture_text", "capture_audio", "convert_capture"], agenda: ["copy_goals"], finances: ["finance_summary", "payment_expense"],
  nutrition: ["nutrition_summary", "copy_meal", "consume_meal", "generate_shopping", "shopping_add", "shopping_edit", "shopping_check", "shopping_remove"],
  reminders: ["reminder_status", "reminder_register", "reminder_unregister"],
  journal: ["list_reviews", "read_review", "create_review", "edit_review", "delete_review"],
  companion: ["conversation_list", "conversation_read", "conversation_start", "conversation_reply", "rename_conversation", "delete_conversation"],
} satisfies Partial<Record<WorkspaceModule | "reminders" | "journal" | "companion", ExtraAction[]>>;

const workspaceGrants = resourceIds.flatMap((section) => operations.map((op) => `${section}_${op}` as const));
const shortcutIds = ["list_tasks", "create_task"] as const;
export const grantIds = [...workspaceGrants, ...fieldIds, ...shortcutIds, ...Object.keys(actionLabels) as ExtraAction[]];
export type AgentGrant = typeof grantIds[number];
export type AccessPolicy = { areas: AccessArea[]; tools: AgentGrant[] };
export const shoppingActions = ["shopping_add", "shopping_edit", "shopping_check", "shopping_remove"] as const;

export function canEditField(grants: AgentGrant[], section: Section, field: string) {
  if (section === "nutritionShoppingLists" && field === "items") return shoppingActions.some((id) => grants.includes(id));
  return grants.includes(editGrant(section, field));
}

export function grantArea(id: AgentGrant): AccessArea {
  if (extraGroups.journal.some((item) => item === id)) return "journal";
  if (extraGroups.companion.some((item) => item === id)) return "companion";
  return "workspace";
}

export function operationGrants(section: Section, op: Operation): AgentGrant[] {
  const ids: AgentGrant[] = [`${section}_${op}`];
  if (section === "tasks" && op === "read") ids.push("list_tasks");
  if (section === "tasks" && op === "create") ids.push("create_task");
  return ids;
}

export function isReadOnly(id: AgentGrant) {
  return id.endsWith("_read") || ["list_tasks", "read_review", "list_reviews", "conversation_list",
    "reminder_status", "finance_summary", "nutrition_summary"].includes(id);
}

export const reminderIds = ["status", "register", "unregister"] as const;
const combinedTools = {
  process_capture: ["capture_text", "capture_audio"],
  reminder_subscription: extraGroups.reminders,
  save_review: ["create_review", "edit_review"],
  list_conversations: ["conversation_list", "conversation_read"],
  send_message: ["conversation_start", "conversation_reply"],
} satisfies Partial<Record<AgentTool, AgentGrant[]>>;
export const aggregateReads = {
  read_finances: "finances", read_agenda: "agenda", read_nutrition: "nutrition", list_expectations: "expectations",
} as const;

export function registeredTools(grants: AgentGrant[]) {
  const enabled = new Set(grants);
  return toolIds.filter((id) => {
    if (id === "task_view_preferences") return enabled.has("list_tasks") && enabled.has("task_status");
    if (id === "manage_workspace") return [...workspaceGrants, ...fieldIds, ...shoppingActions].some((grant) => enabled.has(grant));
    if (id in combinedTools) return combinedTools[id as keyof typeof combinedTools].some((grant) => enabled.has(grant));
    if (id in aggregateReads) {
      const group = aggregateReads[id as keyof typeof aggregateReads];
      return resourceIds.every((section) => resources[section][0] !== group || enabled.has(`${section}_read`));
    }
    return enabled.has(id as AgentGrant);
  });
}

// Expand old module permissions only on read. Never reactivate a removed action on save.
const legacy: Record<string, AgentGrant[]> = {
  ...combinedTools, manage_workspace: [...workspaceGrants, ...fieldIds, ...shoppingActions],
};
for (const group of moduleIds) {
  const sections = resourceIds.filter((section) => resources[section][0] === group);
  for (const op of operations) {
    const key = `${group}_${op === "edit" ? "update" : op}`;
    legacy[key] = sections.map((section) => `${section}_${op}` as const);
    if (op === "edit") legacy[key].push(...fieldIds.filter((id) => sections.includes(fieldActions[id][0])));
    if (op === "edit" && group === "nutrition") legacy[key].push(...shoppingActions);
  }
}
for (const [id, group] of Object.entries(aggregateReads)) legacy[id] = legacy[`${group}_read`];
export const storedGrantIds = [...new Set([...grantIds, ...Object.keys(legacy)])];

function expand(input: unknown) {
  const ids = new Set<unknown>();
  if (Array.isArray(input)) for (const id of input) {
    if (typeof id !== "string") continue;
    if (Object.hasOwn(legacy, id)) legacy[id].forEach((grant) => ids.add(grant));
    else ids.add(id);
  }
  return ids;
}

export function selectedGrants(policy: AccessPolicy, selection: unknown): AgentGrant[] {
  if (selection == null) return policy.tools;
  const enabled = expand(selection);
  return policy.tools.filter((id) => enabled.has(id));
}

export function delegateAll(selected: AccessArea[]): AccessPolicy {
  return { areas: [...selected], tools: grantIds.filter((id) => selected.includes(grantArea(id))) };
}

export function policyFromRecord(record: Record<string, unknown>): AccessPolicy {
  const allowed = areaIds.filter((area) => record[`block_${area}`] === false);
  const selected = expand(record.agent_tools);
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
