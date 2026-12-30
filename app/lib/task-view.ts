import type { Task, WorkspaceData } from "./tasks";

export const taskOptions = {
  view: { list: "Lista", compact: "Compacta", kanban: "Kanban", calendar: "Calendario" },
  status: { all: "Todas", pending: "Activas", completed: "Hechas", unstarted: "Sin empezar", in_progress: "En curso", waiting: "Esperando" },
  period: { all: "Cualquier fecha", today: "Hoy", tomorrow: "Mañana", this_week: "Esta semana", next_week: "Próxima semana",
    this_month: "Este mes", overdue: "Atrasadas", undated: "Sin fecha" },
  priority: { all: "Todas", high: "Alta", normal: "Normal", low: "Baja" },
  sortBy: { default: "Predeterminado", date: "Fecha", priority: "Prioridad", title: "Título" },
  groupBy: { none: "Sin agrupar", subject: "Materia", date: "Fecha", priority: "Prioridad", status: "Estado" },
} as const;
export type TaskView = { [K in keyof typeof taskOptions]: keyof typeof taskOptions[K] };
export const defaultView: TaskView = {
  view: "list", status: "all", period: "all", priority: "all", sortBy: "default", groupBy: "none",
};
export type TaskRow = Pick<Task, "id" | "title" | "notes" | "status" | "hacerEl" | "venceEl" | "priority"> & { subjects?: string[] };
export const statusLabels = { pending: "Pendientes", in_progress: "En curso", waiting: "Esperando", completed: "Hechas" };
export const priorityRank = { high: 0, normal: 1, low: 2 };

export function taskDay(row: Pick<TaskRow, "hacerEl" | "venceEl">) {
  return row.hacerEl || row.venceEl || "";
}

export function matchesStatus(status: Task["status"], filter: TaskView["status"]) {
  if (filter === "all") return true;
  if (filter === "pending") return status !== "completed";
  return filter === "unstarted" ? status === "pending" : status === filter;
}

function shift(day: string, delta: number) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

export function selectTasks(data: Pick<WorkspaceData, "tasks" | "subjects">, options: TaskView, today: string) {
  const monday = shift(today, -((new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7));
  const next = shift(monday, 7);
  const end = shift(next, 7);
  const tomorrow = shift(today, 1);
  function inPeriod(row: Task) {
    const day = taskDay(row);
    switch (options.period) {
      case "all": return true;
      case "undated": return !day;
      case "overdue": return row.status !== "completed" && !!day && (row.venceEl || day) < today;
      case "today": return day === today;
      case "tomorrow": return day === tomorrow;
      case "this_week": return day >= monday && day < next;
      case "next_week": return day >= next && day < end;
      case "this_month": return day.startsWith(today.slice(0, 7));
    }
  }
  const tasks = data.tasks.filter(task => matchesStatus(task.status, options.status) && inPeriod(task)
    && (options.priority === "all" || task.priority === options.priority));
  const byDate = (a: Task, b: Task) => (taskDay(a) || "9999-99-99").localeCompare(taskDay(b) || "9999-99-99");
  if (options.sortBy === "date") tasks.sort(byDate);
  if (options.sortBy === "priority") tasks.sort((a,b) => priorityRank[a.priority] - priorityRank[b.priority] || byDate(a,b));
  if (options.sortBy === "title") tasks.sort((a,b) => a.title.localeCompare(b.title, "es", { numeric: true }));
  const subjects = new Map(data.subjects.map(subject => [subject.id, subject.name]));
  return tasks.map(({ id, title, notes, status, hacerEl, venceEl, priority, subjectIds, updatedAt }) => {
    const row: TaskRow = { id, title, notes, status, hacerEl, venceEl, priority };
    if (options.groupBy === "subject") {
      row.subjects = [...new Set(subjectIds.flatMap(key => subjects.get(key) ?? []))];
    }
    return { row, updatedAt };
  });
}
