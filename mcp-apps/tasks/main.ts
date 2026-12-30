import { App } from "@modelcontextprotocol/ext-apps";
import type { CallToolResult } from "@modelcontextprotocol/client";
import type { Task } from "../../app/lib/tasks";

type Row = Pick<Task, "id" | "title" | "notes" | "status" | "hacerEl" | "venceEl" | "priority">;
const app = new App({ name: "Epixodo Tareas", version: "1.0.0" });
const list = document.querySelector<HTMLUListElement>("#list")!;
const refresh = document.querySelector<HTMLButtonElement>("#refresh")!;
const notice = document.querySelector("#notice")!;
const filters = document.querySelectorAll<HTMLButtonElement>("[data-filter]");
const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
let rows: Row[] = [];
let versions: Record<string, string> | undefined;
let filter = "all";
let busy = false;
let loaded = false;

function setTheme(theme?: string) {
  document.documentElement.dataset.theme = theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function taskRow(task: Row) {
  const row = document.createElement("li");
  const done = task.status === "completed";
  row.classList.toggle("completed", done);
  const check = document.createElement("input");
  check.type = "checkbox";
  check.checked = done;
  check.setAttribute("aria-label", (done ? "Reabrir " : "Completar ") + task.title);
  const version = versions && Object.hasOwn(versions, task.id) ? versions[task.id] : undefined;
  check.disabled = busy || !version;
  check.onchange = () => {
    check.checked = done;
    if (version && !busy) void changeStatus(task, version);
  };

  const body = document.createElement("div");
  const title = document.createElement(task.notes ? "summary" : "span");
  title.textContent = task.title;
  title.className = "title";
  if (task.notes) {
    const details = document.createElement("details");
    const notes = document.createElement("p");
    notes.textContent = task.notes;
    details.append(title, notes);
    body.append(details);
  } else body.append(title);

  const meta = document.createElement("div");
  meta.className = "meta";
  function label(text: string, style = "") {
    const span = document.createElement("span");
    span.className = style;
    span.textContent = text;
    meta.append(span);
  }
  if (!done) {
    if (task.status === "in_progress") label("En curso", "state");
    if (task.status === "waiting") label("Esperando", "state");
    if (task.priority === "high") label("Prioridad alta", "warn");
    if (task.priority === "low") label("Prioridad baja");
    if (task.hacerEl && task.hacerEl !== task.venceEl) label("Hacer el " + formatDate(task.hacerEl));
    if (task.venceEl) {
      const overdue = new Date(task.venceEl + "T23:59:59.999") < new Date();
      label((overdue ? "Venció el " : "Vence el ") + formatDate(task.venceEl), overdue ? "warn" : "");
    }
  }
  if (meta.childElementCount) body.append(meta);
  row.append(check, body);
  return row;
}

function formatDate(value: string) {
  const date = new Date(value + "T12:00:00");
  return dateFormat.format(date) + (date.getFullYear() === new Date().getFullYear() ? "" : " " + date.getFullYear());
}

function render(message = "") {
  const canCall = Boolean(app.getHostCapabilities()?.serverTools);
  refresh.disabled = !canCall || busy;
  const done = rows.filter(task => task.status === "completed").length;
  document.querySelector("#count")!.textContent = loaded ? `${done} de ${rows.length} hechas` : "";
  document.querySelector("#arc")!.setAttribute("stroke-dasharray", (rows.length ? 100 * done / rows.length : 0) + " 100");
  for (const button of filters) button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  const visible = rows.filter(task => filter === "all" || (task.status === "completed") === (filter === "done"));
  visible.sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed"));
  list.replaceChildren(...visible.map(taskRow));
  if (!message && !loaded) message = "Cargando tareas…";
  if (!message && !visible.length) message = filter === "all" ? "Todavía no hay tareas." :
    filter === "open" ? "No quedan tareas activas." : "Todavía no completaste tareas.";
  if (!message && !versions) message = "Solo lectura";
  notice.textContent = message;
}

function receive(result: CallToolResult) {
  const first = result.content[0];
  if (result.isError || first?.type !== "text") throw new Error();
  const tasks: Row[] = JSON.parse(first.text);
  if (!Array.isArray(tasks) || tasks.some(task => !task || typeof task.id !== "string" || typeof task.title !== "string")) {
    throw new Error();
  }
  rows = tasks;
  const tokens = result._meta?.["epixodo/taskVersions"];
  versions = app.getHostCapabilities()?.serverTools && tokens && typeof tokens === "object"
    ? tokens as Record<string, string> : undefined;
  loaded = true;
}

async function reload(message = "") {
  busy = true;
  render("Actualizando…");
  try {
    receive(await app.callServerTool({ name: "list_tasks", arguments: {} }));
  } catch {
    rows = [];
    loaded = false;
    versions = undefined;
    message = [message, "No se pudo leer la lista. Volvé a consultar tus tareas."].filter(Boolean).join(" ");
  } finally {
    busy = false;
    render(message);
  }
}

async function changeStatus(task: Row, expectedUpdatedAt: string) {
  busy = true;
  render("Guardando…");
  const status = task.status === "completed" ? "pending" : "completed";
  let message = "";
  try {
    const result = await app.callServerTool({
      name: "manage_workspace",
      arguments: { section: "tasks", action: "update", id: task.id, fields: { status }, expectedUpdatedAt },
    });
    if (result.isError) message = "No se pudo cambiar el estado. Revisá la tarea y tus permisos.";
    else if (result.content.length > 1) message = "Se guardó el cambio con una advertencia de sincronización. Revisá la lista.";
    else message = status === "completed" ? "Tarea completada." : "Tarea reabierta.";
  } catch {
    message = "No se pudo confirmar el cambio. Revisá la lista antes de reintentar.";
  }
  // A successful write may return only an ID. Re-read permissions and fresh versions.
  await reload(message);
}

for (const button of filters) button.onclick = () => {
  filter = button.dataset.filter!;
  render(busy ? notice.textContent ?? "" : "");
};
refresh.onclick = () => void reload();
app.ontoolresult = result => {
  if (busy) return;
  try {
    receive(result);
    render();
  } catch {
    rows = [];
    loaded = false;
    versions = undefined;
    render("No se pudieron cargar las tareas. Volvé a consultar la lista.");
  }
};
app.ontoolcancelled = () => {
  rows = [];
  loaded = false;
  versions = undefined;
  render("Consulta cancelada.");
};
app.onhostcontextchanged = context => { if (context.theme) setTheme(context.theme); };
setTheme();
app.connect().then(() => {
  setTheme(app.getHostContext()?.theme);
  refresh.disabled = !app.getHostCapabilities()?.serverTools || busy;
}).catch(() => render("No se pudo conectar la vista. Pedí la lista en texto."));
