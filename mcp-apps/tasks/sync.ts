import type { CallToolResult } from "@modelcontextprotocol/client";
import type { Task } from "../../app/lib/tasks";
import type { TaskRow } from "../../app/lib/task-view";

export type Row = TaskRow;
type Toggle = "completed" | "pending";
type Write = { id: string; status: Toggle; expectedUpdatedAt: string };
type Tools = {
  save: (write: Write) => Promise<CallToolResult>;
  list: () => Promise<CallToolResult>;
  render: (message: string) => void;
};

// Keep server data separate from the latest intent for each checkbox.
export class TaskSync {
  rows: Row[] = [];
  loaded = false;
  private refreshing = false;
  private tools: Tools;
  private versions = new Map<string, string>();
  private pending = new Map<string, Write>();

  constructor(tools: Tools) {
    this.tools = tools;
  }

  get busy() { return this.refreshing || this.pending.size > 0; }
  get editable() { return this.versions.size > 0; }
  canToggle(id: string) { return !this.refreshing && this.versions.has(id); }
  status(row: Row) { return this.pending.get(row.id)?.status ?? row.status; }

  clear() {
    this.rows = [];
    this.loaded = false;
    this.versions.clear();
    this.pending.clear();
  }

  receive(result: CallToolResult, canCall = true) {
    const first = result.content[0];
    if (result.isError || first?.type !== "text") throw new Error();
    const rows: Row[] = JSON.parse(first.text);
    if (!Array.isArray(rows) || rows.some(row => !row || typeof row.id !== "string" || typeof row.title !== "string")) {
      throw new Error();
    }
    // Sort only on load. Rows must not jump under the pointer between clicks.
    const meta = result._meta?.["epixodo/taskView"] as { settings?: { sortBy?: string } } | undefined;
    const order = meta?.settings?.sortBy;
    this.rows = order && order !== "default" ? rows : rows.sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed"));
    const tokens = canCall && result._meta?.["epixodo/taskVersions"];
    this.versions.clear();
    if (tokens && typeof tokens === "object") {
      for (const [id, version] of Object.entries(tokens)) {
        if (typeof version === "string" && version) this.versions.set(id, version);
      }
    }
    this.loaded = true;
  }

  async reload() {
    this.refreshing = true;
    this.tools.render("Actualizando…");
    try {
      this.receive(await this.tools.list());
      return true;
    } catch {
      this.clear();
    } finally {
      this.refreshing = false;
    }
    this.tools.render("No se pudo leer la lista. Volvé a consultar tus tareas antes de reintentar.");
    return false;
  }

  toggle(id: string, checked: boolean) {
    const expectedUpdatedAt = this.versions.get(id);
    if (!expectedUpdatedAt || this.refreshing) return;
    const start = !this.pending.size;
    this.pending.set(id, { id, status: checked ? "completed" : "pending", expectedUpdatedAt });
    this.tools.render("Guardando…");
    if (start) void this.flush();
  }

  // Workspace writes are serialized by owner. Coalesce repeated taps while a
  // write is in flight and use its receipt for the next edit of the same row.
  private async flush() {
    let warning = "";
    let message = "";
    while (this.pending.size) {
      const [write] = this.pending.values();
      const { id, status, expectedUpdatedAt } = write;
      const row = this.rows.find(task => task.id === id);
      if (!row || this.versions.get(id) !== expectedUpdatedAt) {
        // A recovery read must never rebase a queued edit onto somebody else's changes.
        this.pending.delete(id);
        warning = "La lista cambió. Revisá las tareas que quedaron sin guardar.";
        continue;
      }
      if ((row.status === "completed") === (status === "completed")) {
        this.pending.delete(id);
        continue;
      }

      const result = await this.tools.save(write).catch(() => undefined);
      const receipt = result?._meta?.["epixodo/taskUpdate"] as Partial<Pick<Task, "id" | "status" | "updatedAt">> | undefined;
      const latest = this.pending.get(id)!;
      const success = result && !result.isError && result.content.length === 1;
      message = status === "completed" ? "Tarea completada." : "Tarea reabierta.";
      if (success && receipt?.id === id && receipt.status === status && typeof receipt.updatedAt === "string" && receipt.updatedAt) {
        row.status = status;
        this.versions.set(id, receipt.updatedAt);
        if (latest.status === status) this.pending.delete(id);
        else latest.expectedUpdatedAt = receipt.updatedAt;
      } else {
        // Roll back rejected edits. Never repeat a write after a lost response.
        if (!success) this.pending.delete(id);
        if (!result) warning = "No se pudo confirmar el cambio. Revisá la lista antes de reintentar.";
        else if (result.isError) warning = "No se pudo cambiar el estado. Revisá la tarea y tus permisos.";
        else if (!success) warning = "Hubo una advertencia de sincronización. Revisá la lista.";
        if (!await this.reload()) return;
        if (success) {
          // Older servers can return just an ID. Check what was actually saved.
          this.pending.delete(id);
          const version = this.versions.get(id);
          if (this.rows.find(task => task.id === id)?.status !== status) {
            warning = "La tarea cambió. Revisá su estado antes de reintentar.";
          } else if (latest.status !== status) {
            if (version) this.pending.set(id, { ...latest, expectedUpdatedAt: version });
            else warning = "No se pudo guardar el último cambio. Revisá tus permisos.";
          }
        }
      }
      if (this.pending.size) this.tools.render(warning || "Guardando…");
    }
    this.tools.render(warning || message);
  }
}
