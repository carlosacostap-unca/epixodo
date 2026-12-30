import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { pocketBaseRequest } from "./pocketbase-server";
import { defaultView, taskOptions, type TaskView } from "./task-view";
import { WorkspaceInputError } from "./mcp-workspace";
import { withWorkspaceWrite } from "./workspace-write";

function choices<T extends Record<string, string>>(labels: T) {
  return z.enum(Object.keys(labels) as [keyof T & string, ...(keyof T & string)[]]).optional();
}
export const viewInput = z.strictObject({
  view: choices(taskOptions.view).describe("Diseño interactivo de la lista."),
  status: choices(taskOptions.status).describe("pending incluye todas las activas. unstarted solo las que aún no empezaron."),
  period: choices(taskOptions.period).describe("Fecha programada o, si falta, vencimiento. Semana de lunes a domingo. overdue usa el vencimiento si existe."),
  priority: choices(taskOptions.priority),
  sortBy: choices(taskOptions.sortBy).describe("Fecha ascendente, prioridad alta primero o título alfabético."),
  groupBy: choices(taskOptions.groupBy).describe("subject agrupa por asunto o materia y requiere subjects_read."),
});

export function todayForTasks(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: process.env.APP_TIMEZONE || "America/Argentina/Buenos_Aires",
  }).format(now);
}

// One private record per owner. Provision lazily on the first explicit save,
// so an ordinary list_tasks call never changes the database.
const name = "mcp_task_views";
const records = `/api/collections/${name}/records`;
type Stored = { id: string; owner: string; settings: unknown };

async function read(owner: string) {
  const params = new URLSearchParams({ filter: "owner = " + JSON.stringify(owner), perPage: "1" });
  const result = await pocketBaseRequest<{ items: Stored[] }>(records + "?" + params).catch(error => {
    if (error instanceof Error && error.message.startsWith("PocketBase 404:")) return null;
    throw error;
  });
  const record = result?.items[0];
  if (record && record.owner !== owner) throw new Error("Invalid preference owner");
  const parsed = viewInput.safeParse(record?.settings);
  return { id: record?.id, missing: !result, settings: parsed.success ? parsed.data : {} };
}

async function provision() {
  const users = await pocketBaseRequest<{ id: string }>(`/api/collections/${encodeURIComponent(process.env.POCKETBASE_USERS_COLLECTION || "users")}`);
  const rules = { listRule: null, viewRule: null, createRule: null, updateRule: null, deleteRule: null };
  try {
    await pocketBaseRequest("/api/collections", { method: "POST", body: {
      name, type: "base", ...rules,
      fields: [
        { name: "owner", type: "relation", collectionId: users.id, required: true, maxSelect: 1, cascadeDelete: true },
        { name: "settings", type: "json", maxSize: 2048 },
      ],
      indexes: [`CREATE UNIQUE INDEX idx_mcp_task_views_owner ON ${name} (owner)`],
    } });
  } catch (error) {
    // Another process may have created it first.
    const existing = await pocketBaseRequest<Record<string, unknown>>(`/api/collections/${name}`);
    if (Object.keys(rules).some(key => existing[key] !== null)) throw error;
  }
}

export function resolveView(saved: Partial<TaskView>, input: Partial<TaskView>, subjects: boolean): TaskView {
  if (!subjects && input.groupBy === "subject") {
    throw new WorkspaceInputError("Para agrupar por materia, habilitá la consulta de Asuntos en Planificación (subjects_read).");
  }
  const view = { ...defaultView, ...saved, ...input };
  if (!subjects && view.groupBy === "subject") view.groupBy = "none";
  return view;
}

export async function loadView(owner: string, input: Partial<TaskView>, subjects: boolean) {
  return resolveView((await read(owner)).settings, input, subjects);
}

export async function changeView(owner: string, action: "save" | "reset" | "get", input: Partial<TaskView>, subjects: boolean) {
  if ((action === "save") !== (Object.keys(input).length > 0)) {
    throw new WorkspaceInputError("Usá save con al menos una opción. get y reset se usan sin opciones.");
  }
  return withWorkspaceWrite(owner, async () => {
    const current = await read(owner);
    if (action === "get") return loadResult(current.settings);
    if (action === "reset") {
      if (current.id) await pocketBaseRequest(records + "/" + current.id, { method: "DELETE" });
      return loadResult({});
    }
    const settings = resolveView(current.settings, input, subjects);
    if (current.missing) await provision();
    const saved = await pocketBaseRequest<Stored>(current.id ? records + "/" + current.id : records, {
      method: current.id ? "PATCH" : "POST", body: { owner, settings },
    });
    if (saved.owner !== owner || !isDeepStrictEqual(saved.settings, settings)) throw new Error("Invalid saved task view");
    return loadResult(settings);
  });
  function loadResult(settings: Partial<TaskView>) {
    return { action, preferences: resolveView(settings, {}, subjects) };
  }
}
