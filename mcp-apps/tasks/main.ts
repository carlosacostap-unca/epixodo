import { App } from "@modelcontextprotocol/ext-apps";
import { TaskSync, type Row } from "./sync";

const app = new App({ name: "Epixodo Tareas", version: "1.1.0" });
const list = document.querySelector<HTMLUListElement>("#list")!;
const refresh = document.querySelector<HTMLButtonElement>("#refresh")!;
const notice = document.querySelector("#notice")!;
const filters = document.querySelectorAll<HTMLButtonElement>("[data-filter]");
const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
const sync = new TaskSync({
  list: () => app.callServerTool({ name: "list_tasks", arguments: {} }),
  save: ({ id, status, expectedUpdatedAt }) => app.callServerTool({
    name: "manage_workspace",
    arguments: { section: "tasks", action: "update", id, fields: { status }, expectedUpdatedAt },
  }),
  render,
});
let filter = "all";
let displayed: Row[] | undefined;
let views: ReturnType<typeof taskRow>[] = [];

function setTheme(theme?: string) {
  document.documentElement.dataset.theme = theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function taskRow(task: Row) {
  const row = document.createElement("li");
  const check = document.createElement("input");
  check.type = "checkbox";
  check.onchange = () => sync.toggle(task.id, check.checked);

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
  const state = document.createElement("span");
  state.className = "state";
  meta.append(state);
  if (task.priority === "high") label("Prioridad alta", "warn");
  if (task.priority === "low") label("Prioridad baja");
  if (task.hacerEl && task.hacerEl !== task.venceEl) label("Hacer el " + formatDate(task.hacerEl));
  if (task.venceEl) {
    const overdue = new Date(task.venceEl + "T23:59:59.999") < new Date();
    label((overdue ? "Venció el " : "Vence el ") + formatDate(task.venceEl), overdue ? "warn" : "");
  }
  body.append(meta);
  row.append(check, body);

  let previousStatus: Row["status"] | undefined;
  function update() {
    const status = sync.status(task);
    const done = status === "completed";
    const hide = filter !== "all" && done !== (filter === "done");
    if (row.hidden !== hide) row.hidden = hide;
    const disabled = !sync.canToggle(task.id);
    if (check.disabled !== disabled) check.disabled = disabled;
    if (status === previousStatus) return;
    previousStatus = status;
    row.classList.toggle("completed", done);
    check.checked = done;
    check.setAttribute("aria-label", (done ? "Reabrir " : "Completar ") + task.title);
    state.textContent = status === "in_progress" ? "En curso" : status === "waiting" ? "Esperando" : "";
    state.hidden = !state.textContent;
    meta.hidden = done || (state.hidden && meta.childElementCount === 1);
  }
  return { row, update };
}

function formatDate(value: string) {
  const date = new Date(value + "T12:00:00");
  return dateFormat.format(date) + (date.getFullYear() === new Date().getFullYear() ? "" : " " + date.getFullYear());
}

function render(message = "") {
  const canCall = Boolean(app.getHostCapabilities()?.serverTools);
  const { rows, loaded } = sync;
  refresh.disabled = !canCall || sync.busy;
  const done = rows.filter(task => sync.status(task) === "completed").length;
  document.querySelector("#count")!.textContent = loaded ? `${done} de ${rows.length} hechas` : "";
  document.querySelector("#arc")!.setAttribute("stroke-dasharray", (rows.length ? 100 * done / rows.length : 0) + " 100");
  for (const button of filters) button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  // Keep checkboxes, keyboard focus and expanded notes in place during saves.
  if (displayed !== rows) {
    displayed = rows;
    views = rows.map(taskRow);
    list.replaceChildren(...views.map(view => view.row));
  }
  for (const view of views) view.update();
  if (!message && !loaded) message = "Cargando tareas…";
  if (!message && !views.some(view => !view.row.hidden)) message = filter === "all" ? "Todavía no hay tareas." :
    filter === "open" ? "No quedan tareas activas." : "Todavía no completaste tareas.";
  if (!message && !sync.editable) message = "Solo lectura";
  notice.textContent = message;
}

for (const button of filters) button.onclick = () => {
  filter = button.dataset.filter!;
  render(sync.busy ? notice.textContent ?? "" : "");
};
refresh.onclick = async () => {
  if (!sync.busy && await sync.reload()) render();
};
app.ontoolresult = result => {
  if (sync.busy) return;
  try {
    sync.receive(result, Boolean(app.getHostCapabilities()?.serverTools));
    render();
  } catch {
    sync.clear();
    render("No se pudieron cargar las tareas. Volvé a consultar la lista.");
  }
};
app.ontoolcancelled = () => {
  if (sync.busy) return;
  sync.clear();
  render("Consulta cancelada.");
};
app.onhostcontextchanged = context => { if (context.theme) setTheme(context.theme); };
setTheme();
app.connect().then(() => {
  setTheme(app.getHostContext()?.theme);
  refresh.disabled = !app.getHostCapabilities()?.serverTools || sync.busy;
}).catch(() => render("No se pudo conectar la vista. Pedí la lista en texto."));
