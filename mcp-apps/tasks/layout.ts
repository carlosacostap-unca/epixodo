import { priorityRank, statusLabels, taskDay, taskOptions, type TaskRow, type TaskView } from "../../app/lib/task-view";

const monthFormat = new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const date = (day: string) => new Date(day + "T12:00:00");
export function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = "", style = "") {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (style) el.className = style;
  return el;
}

export class Calendar {
  private month = "";
  private day: string | undefined;
  private root = document.querySelector<HTMLElement>("#calendar")!;

  reset(rows: TaskRow[], today: string) {
    const days = rows.map(taskDay).filter(Boolean).sort();
    const month = today.slice(0, 7);
    const initial = days.find(d => d.startsWith(month)) ?? days.find(d => d >= today) ?? days.at(-1);
    this.month = initial?.slice(0, 7) || month;
    this.day = !days.length && rows.length ? "" : undefined;
  }

  show(rows: TaskRow[], today: string, redraw: () => void) {
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(taskDay(row), (counts.get(taskDay(row)) ?? 0) + 1);
    if (this.day === "" && !counts.has("")) this.day = undefined;
    const first = date(this.month + "-01");
    const offset = (first.getDay() + 6) % 7;
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const header = element("div", "", "month");
    const grid = element("div", "", "days");
    const choose = (day?: string) => { this.day = day; redraw(); };
    const move = (delta: number) => {
      first.setMonth(first.getMonth() + delta);
      this.month = String(first.getFullYear()).padStart(4, "0") + "-" + String(first.getMonth() + 1).padStart(2, "0");
      choose();
    };
    const prev = element("button", "‹");
    prev.ariaLabel = "Mes anterior";
    prev.onclick = () => move(-1);
    const next = element("button", "›");
    next.ariaLabel = "Mes siguiente";
    next.onclick = () => move(1);
    header.append(prev, element("strong", monthFormat.format(first)), next);
    for (const label of "LMXJVSD") grid.append(element("span", label));
    for (let i = 0; i < offset; i++) grid.append(element("span"));
    for (let i = 1; i <= last; i++) {
      const day = this.month + "-" + String(i).padStart(2, "0");
      const count = counts.get(day) || 0;
      const button = element("button", String(i));
      if (count) button.append(element("small", String(count)));
      button.ariaLabel = dayFormat.format(date(day)) + ", " + count + (count === 1 ? " tarea" : " tareas");
      button.setAttribute("aria-pressed", String(day === this.day));
      if (day === today) button.setAttribute("aria-current", "date");
      button.onclick = () => choose(day === this.day ? undefined : day);
      grid.append(button);
    }
    const filters = element("div", "", "month-filters");
    const month = element("button", "Todo el mes");
    month.setAttribute("aria-pressed", String(this.day === undefined));
    month.onclick = () => choose();
    filters.append(month);
    if (counts.has("")) {
      const undated = element("button", "Sin fecha · " + counts.get(""));
      undated.setAttribute("aria-pressed", String(this.day === ""));
      undated.onclick = () => choose("");
      filters.append(undated);
    }
    this.root.replaceChildren(header, grid, filters);
    return rows.filter(row => this.day === undefined ? taskDay(row).startsWith(this.month) : taskDay(row) === this.day);
  }
}

type Status = (row: TaskRow) => TaskRow["status"];

function groups(rows: TaskRow[], by: TaskView["groupBy"], status: Status) {
  const map = new Map<string, TaskRow[]>();
  for (const row of rows) {
    const keys = by === "subject" ? row.subjects?.length ? row.subjects : [""] :
      [by === "date" ? taskDay(row) : by === "priority" ? row.priority : by === "status" ? status(row) : ""];
    for (const key of keys) {
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row);
    }
  }
  const rank = (key: string) => by === "priority" ? priorityRank[key as TaskRow["priority"]] : Object.keys(statusLabels).indexOf(key);
  return [...map].sort(([a], [b]) => {
    if (!a || !b) return Number(!a) - Number(!b);
    return by === "priority" || by === "status" ? rank(a) - rank(b) : a.localeCompare(b, "es");
  }).map(([key, items]) => {
    const label = by === "subject" ? key || "Sin materia" : by === "date" ? key ? dayFormat.format(date(key)) : "Sin fecha" :
      by === "priority" ? "Prioridad " + taskOptions.priority[key as TaskRow["priority"]].toLowerCase() :
      by === "status" ? statusLabels[key as TaskRow["status"]] : "";
    return { label, items };
  });
}

export function layout(root: HTMLElement, options: TaskView, rows: TaskRow[], status: Status,
  makeRow: (task: TaskRow) => HTMLElement, collapsed: Set<string>) {
  const board = options.view === "kanban";
  const by = board && options.groupBy === "status" ? "none" :
    options.view === "calendar" && options.groupBy === "none" ? "date" : options.groupBy;
  const fragment = document.createDocumentFragment();
  root.dataset.view = options.view;
  function column(items: TaskRow[]) {
    const list = element("ul");
    list.append(...items.map(makeRow));
    return list;
  }
  for (const { label, items } of groups(rows, by, status)) {
    const container = element("div", "", board ? "board" : "stack");
    if (board) {
      for (const key of Object.keys(statusLabels) as TaskRow["status"][]) {
        const tasks = items.filter(task => status(task) === key);
        const section = element("section", "", key);
        const heading = element("h2", statusLabels[key]);
        heading.append(element("small", String(tasks.length)));
        section.append(heading, column(tasks));
        container.append(section);
      }
    } else container.append(column(items));
    if (label) {
      const details = element("details", "", "group");
      const summary = element("summary", label);
      summary.append(element("small", String(items.length)));
      details.open = !collapsed.has(label);
      details.ontoggle = () => {
        if (details.isConnected) {
          if (details.open) collapsed.delete(label);
          else collapsed.add(label);
        }
      };
      details.append(summary, container);
      fragment.append(details);
    } else fragment.append(container);
  }
  root.replaceChildren(fragment);
}
