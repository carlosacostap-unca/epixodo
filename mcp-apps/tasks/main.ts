import { App } from "@modelcontextprotocol/ext-apps";
import type { CallToolResult } from "@modelcontextprotocol/client";
import { defaultView, matchesStatus, taskOptions, type TaskView } from "../../app/lib/task-view";
import { Calendar, element, layout } from "./layout";
import { TaskSync, type Row } from "./sync";

const app = new App({ name: "Epixodo Tareas", version: "1.2.0" });
const list = document.querySelector<HTMLElement>("#list")!;
const button = (id: string) => document.querySelector<HTMLButtonElement>("#" + id)!;
const refresh = button("refresh");
const configure = button("configure");
const apply = button("apply");
const remember = button("remember");
const reset = button("reset");
const panel = document.querySelector<HTMLElement>("#options")!;
const notice = document.querySelector("#notice")!;
const summary = document.querySelector("#summary")!;
const empty = document.querySelector<HTMLElement>("#empty")!;
const calendar = new Calendar();
const filters = document.querySelectorAll<HTMLButtonElement>("[data-filter]");
const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" });
const names = { view: "Vista", status: "Estado", period: "Período", priority: "Prioridad", sortBy: "Orden", groupBy: "Agrupar" };
const keys = Object.keys(names) as (keyof TaskView)[];
const selects = new Map<keyof TaskView, HTMLSelectElement>();
for (const key of keys) {
  const label = element("label", names[key]);
  const select = element("select");
  select.name = key;
  select.setAttribute("aria-label", names[key]);
  for (const [value, text] of Object.entries(taskOptions[key])) select.add(new Option(text, value));
  label.append(select);
  selects.set(key, select);
  document.querySelector("#fields")!.append(label);
}
let settings = { ...defaultView };
let coverage: TaskView["status"] = "all";
let today = "";
let subjects = false;
let canSave = false;
let saving = false;
let displayed: Row[] | undefined;
let layoutKey = "";
let views: ReturnType<typeof taskRow>[] = [];
const collapsed = new Set<string>();
const opened = new Set<string>();

function readSettings(result: CallToolResult) {
  const info = result._meta?.["epixodo/taskView"] as { settings?: TaskView; today?: string; subjects?: boolean; canSave?: boolean } | undefined;
  if (info?.settings) settings = { ...defaultView, ...info.settings };
  coverage = info?.settings?.status ?? "all";
  today = info?.today || new Date().toISOString().slice(0,10);
  subjects = !!info?.subjects;
  canSave = !!info?.canSave;
}

const sync = new TaskSync({
  list: async () => {
    const result = await app.callServerTool({ name: "list_tasks", arguments: { ...settings } });
    if (!result.isError) readSettings(result);
    return result;
  },
  save: ({ id, status, expectedUpdatedAt }) => app.callServerTool({
    name: "manage_workspace",
    arguments: { section: "tasks", action: "update", id, fields: { status }, expectedUpdatedAt },
  }),
  render,
});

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
    details.open = opened.has(task.id);
    details.ontoggle = () => {
      if (!details.isConnected) return;
      if (details.open) opened.add(task.id);
      else opened.delete(task.id);
    };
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
    const overdue = task.venceEl < today;
    label((overdue ? "Venció el " : "Vence el ") + formatDate(task.venceEl), overdue ? "warn" : "");
  }
  body.append(meta);
  row.append(check, body);

  let previousStatus: Row["status"] | undefined;
  function update() {
    const status = sync.status(task);
    const done = status === "completed";
    const disabled = saving || !sync.canToggle(task.id);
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

function showPanel(open: boolean) {
  panel.hidden = !open;
  configure.setAttribute("aria-expanded", String(open));
  if (!open) return;
  for (const [key, select] of selects) select.value = settings[key];
  selects.get("groupBy")!.querySelector<HTMLOptionElement>('[value="subject"]')!.disabled = !subjects;
  const host = !!app.getHostCapabilities()?.serverTools;
  remember.hidden = reset.hidden = !canSave || !host;
  document.querySelector("#help")!.textContent = !host ? "Pedile al agente una vista nueva para cambiar los filtros." :
    [canSave ? "Aplicar cambia esta vista. Recordar la guarda para futuras consultas." : "Los cambios se aplican a esta vista.",
      !subjects ? "Para agrupar por materia, habilitá la lectura de Asuntos." : ""].join(" ");
}

async function change(next: TaskView, action?: "save" | "reset") {
  if (sync.busy || saving) return;
  let message = "";
  if (action) {
    saving = true;
    render("Guardando preferencias…");
    try {
      const result = await app.callServerTool({ name: "task_view_preferences",
        arguments: action === "reset" ? { action } : { ...next, action } });
      if (result.isError) throw new Error();
      message = action === "save" ? "Vista guardada para próximas consultas." : "Vista predeterminada restablecida.";
    } catch {
      saving = false;
      render("No se pudo confirmar la preferencia. Consultá al agente antes de reintentar.");
      return;
    }
    saving = false;
  }
  const reload = next.period !== settings.period || next.priority !== settings.priority || next.sortBy !== settings.sortBy ||
    (next.groupBy === "subject" && settings.groupBy !== "subject") || (coverage !== "all" && next.status !== coverage);
  settings = next;
  showPanel(false);
  collapsed.clear();
  layoutKey = "";
  calendar.reset(sync.rows, today);
  if (!reload || await sync.reload()) render(message);
}

function render(message = "") {
  const canCall = Boolean(app.getHostCapabilities()?.serverTools);
  const { rows, loaded } = sync;
  const busy = sync.busy || saving;
  refresh.disabled = !canCall || busy;
  configure.disabled = !loaded || busy;
  apply.disabled = remember.disabled = reset.disabled = !canCall || busy;
  for (const filter of filters) {
    const value = filter.dataset.filter;
    filter.disabled = !loaded || busy || (!canCall && coverage !== "all" && value !== coverage);
    filter.setAttribute("aria-pressed", String(value === settings.status));
  }
  const done = rows.filter(task => sync.status(task) === "completed").length;
  document.querySelector("#count")!.textContent = loaded ? `${done} de ${rows.length} hechas` : "";
  document.querySelector("#arc")!.setAttribute("stroke-dasharray", (rows.length ? 100 * done / rows.length : 0) + " 100");
  const info = keys.filter(k => settings[k] !== defaultView[k] && !(k === "status" && ["pending","completed"].includes(settings[k])));
  summary.replaceChildren(...info.map(k => {
    const label = (taskOptions[k] as Record<string, string>)[settings[k]];
    return element("span", (k === "groupBy" ? "Por " : k === "sortBy" ? "Orden · " : k === "priority" ? "Prioridad " : "") + label);
  }));
  const month = settings.view === "calendar";
  document.querySelector<HTMLElement>("#calendar")!.hidden = !month || !loaded;
  if (displayed !== rows) {
    displayed = rows;
    calendar.reset(rows, today || new Date().toISOString().slice(0,10));
    layoutKey = "";
  }
  const status = (task: Row) => sync.status(task);
  const moves = settings.view === "kanban" || settings.groupBy === "status";
  const filtered = rows.filter(task => matchesStatus(status(task), settings.status)
    && !(settings.period === "overdue" && status(task) === "completed"));
  const key = JSON.stringify([settings, filtered.map(task => moves ? [task.id, status(task)] : task.id)]);
  if (key !== layoutKey) {
    layoutKey = key;
    const visible = month && loaded ? calendar.show(filtered, today, () => {
      layoutKey = "";
      render(sync.busy ? notice.textContent ?? "" : "");
    }) : filtered;
    const scrolls = Array.from(list.querySelectorAll(".board"), board => board.scrollLeft);
    views = [];
    layout(list, settings, visible, status, task => {
      const view = taskRow(task);
      views.push(view);
      return view.row;
    }, collapsed);
    list.querySelectorAll(".board").forEach((board,i) => { board.scrollLeft = scrolls[i] ?? 0; });
    empty.hidden = !loaded || visible.length > 0;
    empty.textContent = month ? "Sin tareas para esta selección." : "No hay tareas con estos filtros.";
  }
  for (const view of views) view.update();
  if (!message && !loaded) message = "Cargando tareas…";
  if (!message && !sync.editable && rows.length) message = "Solo lectura";
  notice.textContent = message;
}

function chosen() {
  return Object.fromEntries([...selects].map(([key, select]) => [key, select.value])) as TaskView;
}
configure.onclick = () => showPanel(panel.hidden);
apply.onclick = () => void change(chosen());
remember.onclick = () => void change(chosen(), "save");
reset.onclick = () => void change({ ...defaultView }, "reset");
for (const filter of filters) filter.onclick = () => void change({ ...settings, status: filter.dataset.filter as TaskView["status"] });
refresh.onclick = async () => {
  showPanel(false);
  if (!sync.busy && !saving && await sync.reload()) render();
};
app.ontoolresult = result => {
  if (sync.busy || saving) return;
  showPanel(false);
  opened.clear();
  collapsed.clear();
  try {
    settings = { ...defaultView };
    readSettings(result);
    sync.receive(result, Boolean(app.getHostCapabilities()?.serverTools));
    render();
  } catch {
    sync.clear();
    render("No se pudieron cargar las tareas. Volvé a consultar la lista.");
  }
};
app.ontoolcancelled = () => {
  if (sync.busy || saving) return;
  sync.clear();
  showPanel(false);
  render("Consulta cancelada.");
};
app.onhostcontextchanged = context => { if (context.theme) setTheme(context.theme); };
setTheme();
render();
app.connect().then(() => {
  setTheme(app.getHostContext()?.theme);
  refresh.disabled = !app.getHostCapabilities()?.serverTools || sync.busy;
}).catch(() => render("No se pudo conectar la vista. Pedí la lista en texto."));
