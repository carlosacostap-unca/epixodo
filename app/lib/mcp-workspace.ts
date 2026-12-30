import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { recordSchemas, sections } from "./mcp-workspace-model";
import { getPocketBaseWorkspace, savePocketBaseWorkspace } from "./pocketbase-server";
import { sameWorkspace, WorkspaceReadbackError } from "./pocketbase-normalized";
import { logMcpError } from "./mcp-log";
import { normalizeWorkspaceData } from "./workspace-codec";
import { emptyWorkspace, normalizePhaseOrder, reorderSubjectPhases, sortedSubjectPhases, type WorkspaceData } from "./tasks";
import { withWorkspaceWrite } from "./workspace-write";
import type { AgentGrant } from "./access";

export const workspaceInput = z.strictObject({
  section: z.enum(sections),
  action: z.enum(["describe", "list", "get", "create", "update", "delete"]),
  id: z.string().min(1).max(160).optional().describe("ID obtenido de list. El perfil de nutrición es único y se usa sin ID."),
  fields: z.record(z.string(), z.json()).optional().describe("Campos de la sección. Consultá describe para conocer los tipos y valores admitidos."),
  offset: z.int().nonnegative().default(0), limit: z.int().min(1).max(200).default(50),
  expectedUpdatedAt: z.string().optional().describe("Para actualizar o eliminar solamente la versión leída."),
});
type Input = z.output<typeof workspaceInput>;
export class WorkspaceInputError extends Error {}
// Keep the tool's text response unchanged. Only list_tasks clients can receive
// the saved status and version needed for another edit in the interactive view.
export class TaskStatusUpdate {
  readonly value: unknown;
  readonly receipt: { id: string; status: string; updatedAt: string };
  constructor(value: unknown, { id, status, updatedAt }: WorkspaceData["tasks"][number]) {
    this.value = value;
    this.receipt = { id, status, updatedAt };
  }
}

export class SavedWithWarning {
  readonly value: unknown;
  readonly verified: boolean;
  constructor(value: unknown, verified: boolean) {
    this.value = value;
    this.verified = verified;
  }
}

function invalid(message: string): never { throw new WorkspaceInputError(message); }

function checkHierarchy(rows: { id: string; parent: string | null }[]) {
  const parents = new Map(rows.map(({ id, parent }) => [id, parent]));
  const verified = new Set<string>();
  for (const { id } of rows) {
    const path = new Set<string>();
    let current: string | null = id;
    while (current && !verified.has(current)) {
      if (!parents.has(current) || path.has(current)) invalid("La jerarquía contiene una relación inexistente o circular.");
      path.add(current);
      current = parents.get(current) ?? null;
    }
    for (const seen of path) verified.add(seen);
  }
}

function checkRelations(data: WorkspaceData) {
  checkHierarchy(data.subjects.map((s) => ({ id: s.id, parent: s.parentSubjectId })));
  checkHierarchy(data.tasks.map((t) => ({ id: t.id, parent: t.parentTaskId })));
  const foods = new Set(data.nutritionFoods.map((f) => f.id));
  const recipes = new Set(data.nutritionRecipes.map((r) => r.id));
  const plans = new Set(data.nutritionPlanItems.map((p) => p.id));
  for (const entry of data.nutritionIntakeEntries) {
    if ((entry.sourceId === null) !== (entry.sourceType === null) ||
        (entry.sourceId && !(entry.sourceType === "food" ? foods : recipes).has(entry.sourceId)) ||
        (entry.planItemId && !plans.has(entry.planItemId))) invalid("Revisá el origen del consumo y su comida planificada.");
  }
  function unique(ids: string[]) {
    if (new Set(ids).size !== ids.length) invalid("Hay identificadores duplicados.");
  }
  unique([...data.tasks, ...data.expectations].map((row) => row.id));
  unique(data.nutritionRecipes.flatMap((r) => r.ingredients.map((i) => i.id)));
  for (const list of data.nutritionShoppingLists) {
    unique(list.items.map((i) => i.id));
    if (list.items.some((i) => i.foodId && !foods.has(i.foodId))) invalid("La lista referencia un alimento inexistente.");
  }
}

function findRow(data: WorkspaceData, input: Input) {
  if (input.section === "nutritionProfile") {
    if (input.id) invalid("El perfil se identifica por su titular.");
    return data.nutritionProfile;
  }
  return data[input.section].find((row) => row.id === input.id) ?? null;
}

export function changeWorkspace(data: WorkspaceData, input: Input, now = new Date().toISOString()) {
  const { action, section, fields } = input;
  const profile = section === "nutritionProfile";
  const current = findRow(data, input);
  if (action === "create" && current) invalid("El registro ya existe.");
  if (action !== "create" && !current) invalid("Registro inexistente en tu espacio.");
  if (input.expectedUpdatedAt && current?.updatedAt !== input.expectedUpdatedAt) invalid("El registro cambió. Volvé a leerlo.");
  const id = profile ? undefined : input.id ?? crypto.randomUUID();
  let record: Record<string, unknown> | null = null;
  if (action !== "delete") {
    if (!fields || !Object.keys(fields).length) invalid("Indicá los campos que querés guardar.");
    const original: Record<string, unknown> = { ...current };
    if (section === "financeAccounts" && current && fields.currency !== undefined && fields.currency !== original.currency &&
        (data.financeEntries.some((entry) => entry.accountId === id) || data.financeDuePayments.some((payment) => payment.accountId === id))) {
      invalid("La cuenta tiene movimientos o pagos vinculados. Conservá su moneda.");
    }
    const createdAt = original.createdAt ?? now;
    delete original.createdAt;
    delete original.updatedAt;
    delete original.id;
    const parsed = recordSchemas[section].safeParse({ ...original, ...fields });
    if (!parsed.success) invalid(parsed.error.issues.map((i) => i.path.join(".") + " " + i.message).join(", "));
    record = { ...parsed.data, ...(profile ? {} : { id, createdAt }), updatedAt: now };
    if (record.reminder === null) delete record.reminder;
    if (section === "financeEntries" && (record.expense === null || record.kind === "income")) delete record.expense;
    if (record.inboxReviewed === false) delete record.inboxReviewed;
    if (section === "tasks") record.completedAt = record.status === "completed" ? record.completedAt ?? now : null;
    if (section === "financeDuePayments") record.paidAt = record.status === "paid" ? record.paidAt ?? now : null;
    if (section === "expectations") record.resolvedAt = record.status === "pending" ? null : record.resolvedAt ?? now;
  }
  let replacement: unknown = record;
  if (section !== "nutritionProfile") {
    const rows = data[section];
    if (action === "create") replacement = [...rows, record];
    else if (action === "delete") replacement = rows.filter((row) => row.id !== id);
    else replacement = rows.map((row) => row.id === id ? record : row);
  }
  const next = { ...data, [section]: replacement };
  if (section === "phases") {
    if (record && id && (action === "create" || fields?.order !== undefined)) {
      const subjectId = String(record.subjectId);
      const ids = sortedSubjectPhases(next.phases, subjectId).map((phase) => phase.id).filter((item) => item !== id);
      const position = fields?.order === undefined ? ids.length : Number(record.order);
      ids.splice(position, 0, id);
      next.phases = reorderSubjectPhases(next.phases, subjectId, ids);
    }
    next.phases = normalizePhaseOrder(next.phases);
  }
  // Reject invalid or dangling references before the normalized writer makes any changes.
  // Removing a referenced record requires unlinking its dependents first.
  const normalized = normalizeWorkspaceData(next);
  if (!isDeepStrictEqual(next, normalized)) invalid("Revisá los datos y sus relaciones. Desvinculá los registros dependientes antes de eliminarlos.");
  checkRelations(normalized);
  return { workspace: normalized, id };
}

function checkShoppingEdits(before: WorkspaceData, after: WorkspaceData, id: string | undefined, grants: AgentGrant[]) {
  const items = (data: WorkspaceData) => data.nutritionShoppingLists.find((list) => list.id === id)?.items ?? [];
  const previous = new Map(items(before).map((item) => [item.id, item]));
  const requireAction = (action: AgentGrant) => {
    if (!grants.includes(action)) invalid("No se autorizó este cambio de productos en la lista.");
  };
  for (const { checked, ...fields } of items(after)) {
    const original = previous.get(fields.id);
    if (!original) {
      requireAction("shopping_add");
      if (checked) requireAction("shopping_check");
    } else {
      const { checked: wasChecked, ...oldFields } = original;
      if (wasChecked !== checked) requireAction("shopping_check");
      if (!isDeepStrictEqual(oldFields, fields)) requireAction("shopping_edit");
      previous.delete(fields.id);
    }
  }
  if (previous.size) requireAction("shopping_remove");
}

// A single-record operation can succeed even if syncing another collection fails.
// Compare the complete record (including its version), never just its ID or status.
function verificationScope(data: WorkspaceData, target?: Input): WorkspaceData {
  if (!target) return data;
  const row = findRow(data, target);
  return { ...emptyWorkspace(), [target.section]: target.section === "nutritionProfile" ? row : row ? [row] : [] };
}

export async function saveAgentWorkspace<T>(
  owner: string, workspace: WorkspaceData, result: (saved: WorkspaceData) => T, target?: Input,
) {
  let saved: WorkspaceData;
  try {
    saved = await savePocketBaseWorkspace(owner, workspace);
  } catch (error) {
    // Stay inside the owner's write lock. Never retry a mutation after an ambiguous response.
    const acknowledged = error instanceof WorkspaceReadbackError;
    try {
      saved = await getPocketBaseWorkspace(owner);
    } catch (readError) {
      logMcpError("workspace.recheck", readError);
      if (!acknowledged) throw error;
      logMcpError("workspace.readback", error.cause);
      return new SavedWithWarning(result(workspace), false);
    }
    if (!sameWorkspace(verificationScope(saved, target), verificationScope(workspace, target))) {
      if (acknowledged) logMcpError("workspace.readback", error.cause);
      throw error;
    }
    logMcpError("workspace.saved", acknowledged ? error.cause : error);
    return new SavedWithWarning(result(saved), true);
  }
  return result(saved);
}

export async function operateWorkspace(owner: string, input: Input, grants: AgentGrant[]) {
  if (input.action === "describe") return z.toJSONSchema(recordSchemas[input.section], { io: "input" });
  if (input.action === "get" || input.action === "list") {
    const data = await getPocketBaseWorkspace(owner);
    if (input.action === "get") return findRow(data, input);
    const value = data[input.section];
    const rows = Array.isArray(value) ? value : value ? [value] : [];
    return { total: rows.length, items: rows.slice(input.offset, input.offset + input.limit) };
  }
  if ((process.env.POCKETBASE_NORMALIZED_READS === "false") !== (process.env.POCKETBASE_NORMALIZED_WRITES === "false")) {
    invalid("La lectura y escritura del espacio deben usar el mismo almacenamiento.");
  }
  return withWorkspaceWrite(owner, async () => {
    const data = await getPocketBaseWorkspace(owner);
    const { workspace, id } = changeWorkspace(data, input);
    if (input.section === "nutritionShoppingLists" && input.action === "update" && input.fields?.items) {
      checkShoppingEdits(data, workspace, id, grants);
    }
    const target = { ...input, id };
    return saveAgentWorkspace(owner, workspace, (saved) => {
      if (input.action === "delete") return { deleted: true };
      const value = input.action === "update" && !grants.includes(`${input.section}_read`)
        ? { updated: true, id } : findRow(saved, target);
      if (input.section === "tasks" && input.action === "update" && input.fields?.status && grants.includes("list_tasks")) {
        const task = saved.tasks.find(row => row.id === id);
        if (task) return new TaskStatusUpdate(value, task);
      }
      return value;
    }, target);
  });
}
