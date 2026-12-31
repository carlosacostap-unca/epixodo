import { z } from "zod";
import { isValidDateOnly } from "../../lib/tasks";

export const categories = { salary: "Recibo de sueldo", social: "Cargas sociales", transfer: "Transferencia" };
export const leaveTypes = ["Vacaciones", "Enfermedad", "Personal", "Otra"] as const;
export const maxFile = 10 * 1024 * 1024;

const id = z.string().regex(/^[a-zA-Z0-9]{15}$/);
const month = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/);
const date = z.string().refine(isValidDateOnly);
const money = z.int().positive().max(999_999_999_99);
const title = z.string().trim().min(1).max(120);
const note = z.string().trim().max(500);
const person = z.strictObject({
  kind: z.literal("person"), name: title, mode: z.enum(["monthly", "hourly"]),
  rate: money.nullable(), archived: z.boolean(), note,
});
const shift = z.strictObject({
  kind: z.literal("shift"), person: id, date, minutes: z.int().min(1).max(1440), rate: money, note,
});
const document = z.strictObject({
  kind: z.literal("document"), person: id, category: z.enum(["salary", "social", "transfer"]),
  month, date, amount: money.nullable(), note,
});
const leave = z.strictObject({
  kind: z.literal("leave"), person: id, type: z.enum(leaveTypes), start: date, end: date, note,
});
const purchase = z.strictObject({
  kind: z.literal("purchase"), person: id, title, date, first: month, total: money, count: z.int().min(1).max(120),
  returned: z.array(date.nullable()).max(120), note,
});
export const valueSchema = z.discriminatedUnion("kind", [person, shift, document, leave, purchase]);
export type Value = z.infer<typeof valueSchema>;
export type Kind = Value["kind"];
export type Entry<K extends Kind = Kind> = Extract<Value, { kind: K }> & {
  id: string; revision: string; filename: string; shared: boolean; storage?: "pocketbase" | "s3";
};
export const copyCommand = z.strictObject({ action: z.literal("copy"), id, revision: z.uuid() });
export type CopyCommand = z.infer<typeof copyCommand>;
export const commandSchema = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), value: valueSchema }),
  z.strictObject({ action: z.literal("edit"), id, revision: z.uuid(), value: valueSchema }),
  z.strictObject({ action: z.literal("delete"), id, revision: z.uuid() }),
]);
export type Command = z.infer<typeof commandSchema>;

export function values(entry: Entry): Value {
  const copy = { ...entry } as Partial<Entry>;
  delete copy.id;
  delete copy.revision;
  delete copy.filename;
  delete copy.shared;
  delete copy.storage;
  return copy as Value;
}

export function parseMoney(text: string) {
  const raw = text.trim().replace(/^\$\s*/, "");
  const normalized = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(raw) ? raw.replaceAll(".", "") : raw;
  if (!/^\d{1,9}([.,]\d{1,2})?$/.test(normalized)) return null;
  const [units, cents = ""] = normalized.split(/[.,]/);
  return Number(units) * 100 + Number(cents.padEnd(2, "0")) || null;
}

export function shiftAmount(row: Pick<Entry<"shift">, "minutes" | "rate">) {
  return Math.round(row.minutes * row.rate / 60);
}

export function changeMonth(value: string, step: number) {
  const d = new Date(value + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + step);
  return d.toISOString().slice(0, 7);
}

export function daysIn(leave: Pick<Entry<"leave">, "start" | "end">, period = "") {
  const first = period.length === 4 ? period + "-01-01" : period + "-01";
  const until = period.length === 4 ? (Number(period) + 1) + "-01-01" : period ? changeMonth(period, 1) + "-01" : "";
  const start = Math.max(Date.parse(leave.start), period ? Date.parse(first) : -Infinity);
  const end = Math.min(Date.parse(leave.end) + 86400000, until ? Date.parse(until) : Infinity);
  return Math.max(0, (end - start) / 86400000);
}

export function installments(purchase: Extract<Value, { kind: "purchase" }>) {
  const { total, count, first, returned } = purchase;
  return Array.from({ length: count }, (_, index) => ({
    month: changeMonth(first, index), returned: returned[index],
    amount: Math.floor(total / count) + Number(index < total % count),
  }));
}

export function validateChange(rows: Entry[], command: Command, hasUpload: boolean) {
  const current = command.action === "create" ? undefined : rows.find(row => row.id === command.id);
  if (command.action !== "create" && (!current || current.revision !== command.revision)) {
    return "El registro cambió. Actualizá la vista antes de reintentar.";
  }
  if (command.action === "delete") {
    if (current?.kind === "person" && rows.some(row => row.kind !== "person" && row.person === current.id)) {
      return "Hay movimientos de esta persona. Archivala para conservar su historial.";
    }
    return;
  }
  const v = command.value;
  if (current && (current.kind !== v.kind || (current.kind !== "person" && v.kind !== "person" && v.person !== current.person))) {
    return "No se puede cambiar de titular ni de tipo de registro.";
  }
  if (hasUpload && v.kind !== "document") return "Adjuntá el archivo en Comprobantes.";
  if (v.kind === "person") return;
  const worker = rows.find(row => row.kind === "person" && row.id === v.person);
  if (!worker) return "Elegí una persona de tu lista.";
  if (v.kind === "document") {
    if (v.category === "transfer" && !v.amount) return "Indicá el importe transferido.";
    if (v.category !== "transfer" && !hasUpload && !current?.filename) return "Adjuntá un comprobante.";
  }
  if (v.kind === "shift" && rows.reduce((sum, row) => sum + (row.kind === "shift" && row.person === v.person &&
    row.id !== current?.id && row.date === v.date ? row.minutes : 0), v.minutes) > 1440) return "Las jornadas del día superan las 24 horas.";
  if (v.kind === "leave") {
    if (v.start > v.end) return "El último día debe ser igual o posterior al primero.";
    if (rows.some(row => row.kind === "leave" && row.person === v.person && row.id !== current?.id &&
      row.start <= v.end && row.end >= v.start)) return "Ya hay una licencia que incluye parte de ese período.";
  }
  if (v.kind === "purchase") {
    if (v.returned.length !== v.count || v.total < v.count || v.first < v.date.slice(0,7)) return "Revisá el importe, la cantidad y el primer mes de las cuotas.";
    if (v.returned.some(day => day && day < v.date)) return "La devolución no puede ser anterior a la compra.";
    if (current?.kind === "purchase" && current.returned.some(Boolean) &&
        (v.first !== current.first || v.total !== current.total || v.count !== current.count)) {
      return "Hay devoluciones registradas. Conservá el importe, el primer mes y la cantidad de cuotas.";
    }
  }
}

export function monthly(rows: Entry[], person: string, month: string) {
  const shifts = rows.filter((row): row is Entry<"shift"> => row.kind === "shift" && row.person === person && row.date.startsWith(month));
  const documents = rows.filter((row): row is Entry<"document"> => row.kind === "document" && row.person === person && row.month === month);
  const leaves = rows.filter((row): row is Entry<"leave"> => row.kind === "leave" && row.person === person);
  const purchases = rows.filter((row): row is Entry<"purchase"> => row.kind === "purchase" && row.person === person);
  const paid = documents.reduce((sum, row) => sum + (row.category === "transfer" ? row.amount ?? 0 : 0), 0);
  const earned = shifts.reduce((sum, row) => sum + shiftAmount(row), 0);
  const minutes = shifts.reduce((sum, row) => sum + row.minutes, 0);
  const outstanding = purchases.flatMap(installments).filter(item => !item.returned);
  return { shifts, documents, leaves, purchases, paid, earned, minutes, outstanding };
}
