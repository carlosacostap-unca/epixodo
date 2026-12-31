import { pocketBaseRequest as request, protectedPocketBaseFile, PocketBaseValidationError } from "../../lib/pocketbase-server";
import { withWorkspaceWrite } from "../../lib/workspace-write";
import { type Command, type CopyCommand, type Entry, maxFile, validateChange, valueSchema } from "./model";
import { checkSession, newAccess, openSession, portalSchema, type Access } from "./portal";

import { CareError, checkedKey, discardObject, putObject, readObject, storageMode } from "./storage";
export { CareError };

const name = "elita_records";
const base = "/api/collections/" + name;
const records = base + "/records";
const mimeTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const rules = ["listRule", "viewRule", "createRule", "updateRule", "deleteRule"];
type Schema = { fields: { name: string; type: string; protected?: boolean }[] } & Record<string, unknown>;
type Stored = { id: string; owner: string; person: string; revision: string; data: unknown; attachment: string; filename: string; portal?: unknown };
type Grant = { owner: string; person?: string };
const missing = (error: unknown) => error instanceof Error && error.message.startsWith("PocketBase 404:");

async function schema(create: boolean) {
  let collection: Schema;
  try {
    collection = await request<Schema>(base);
  } catch (error) {
    if (!missing(error)) throw error;
    if (!create) return false;
    const users = await request<{ id: string }>("/api/collections/" + encodeURIComponent(process.env.POCKETBASE_USERS_COLLECTION || "users"));
    try {
      collection = await request<Schema>("/api/collections", { method: "POST", body: {
        name, type: "base", ...Object.fromEntries(rules.map(key => [key, null])),
        fields: [
          { name: "owner", type: "relation", collectionId: users.id, maxSelect: 1, cascadeDelete: true, required: true },
          { name: "person", type: "text", max: 15 },
          { name: "revision", type: "text", required: true, max: 36 },
          { name: "data", type: "json", required: true, maxSize: 32768 },
          { name: "portal", type: "json", maxSize: 2048 },
          { name: "filename", type: "text", max: 200 },
          { name: "attachment", type: "file", maxSelect: 1, protected: true, maxSize: maxFile, mimeTypes },
        ],
        indexes: ["CREATE INDEX idx_elita_person ON elita_records (owner, person)"],
      } });
    } catch { collection = await request<Schema>(base); }
  }
  if (rules.some(key => collection[key] !== null) ||
      !collection.fields.some(field => field.name === "attachment" && field.type === "file" && field.protected)) {
    throw new Error("Se requiere almacenamiento privado para Elita.");
  }
  return true;
}

// Only the server may attach an object key to the private JSON record.
function unpack(row: Stored) {
  if (!row.data || typeof row.data !== "object") throw new Error("Registro inválido.");
  const { objectKey, ...data } = row.data as Record<string, unknown>;
  const key = objectKey === undefined ? undefined : checkedKey(row.owner, row.person, objectKey);
  return { value: valueSchema.parse(data), key };
}

function expose(row: Stored, manager = true): Entry {
  const { value, key } = unpack(row);
  if ((value.kind === "person" ? "" : value.person) !== row.person) throw new Error("Registro inconsistente.");
  const entry: Entry = { ...value, id: row.id, revision: row.revision, filename: row.filename || "", shared: !!row.portal };
  if (manager && (key || row.attachment)) entry.storage = key ? "s3" : "pocketbase";
  return entry;
}

async function find(grant: Grant, id?: string) {
  const parts = ["owner = " + JSON.stringify(grant.owner)];
  if (grant.person) {
    const key = JSON.stringify(grant.person);
    parts.push(`(person = ${key} || id = ${key})`);
  }
  if (id) parts.push("id = " + JSON.stringify(id));
  const params = new URLSearchParams({ filter: parts.join(" && "), sort: "id", perPage: "500" });
  const rows: Stored[] = [];
  for (let page = 1; ; page++) {
    params.set("page", String(page));
    const result = await request<{items: Stored[]; totalPages: number}>(records + "?" + params);
    for (const row of result.items) {
      if (row.owner !== grant.owner || (grant.person && row.id !== grant.person && row.person !== grant.person) ||
        (id && row.id !== id)) throw new Error("Acceso inválido.");
      rows.push(row);
    }
    if (page >= result.totalPages) return rows;
  }
}

export async function listCare(grant: Grant) {
  return await schema(false) ? (await find(grant)).map(row => expose(row, !grant.person)) : [];
}

async function personAccess(id: string) {
  if (!/^[a-zA-Z0-9]{15}$/.test(id) || !await schema(false)) return null;
  const row = await request<Stored>(records + "/" + id).catch(error => {
    if (missing(error)) return null;
    throw error;
  });
  if (!row || row.id !== id || !row.portal) return null;
  const person = expose(row);
  if (person.kind !== "person" || person.archived) return null;
  return { owner: row.owner, access: portalSchema.parse(row.portal) };
}

export async function signIn(input: { id: string; token: string; dni: string }) {
  const person = await personAccess(input.id);
  return person && openSession(input, person.access);
}

export async function viewer(session: string, expected: string) {
  if (!session || !expected || session.split(".")[0] !== expected) return null;
  const record = await personAccess(expected);
  if (!record || !checkSession(session, expected, record.access)) return null;
  return { owner: record.owner, person: expected };
}

export async function download(grant: Grant, id: string) {
  if (!/^[a-zA-Z0-9]{15}$/.test(id) || !await schema(false)) throw new CareError("Archivo no encontrado.", 404);
  const [row] = await find(grant, id);
  if (!row || expose(row).kind !== "document") throw new CareError("Archivo no encontrado.", 404);
  const { key } = unpack(row);
  if (!key && !row.attachment) throw new CareError("Archivo no encontrado.", 404);
  const body = key ? await readObject(key) : await protectedPocketBaseFile(name, id, row.attachment);
  return new Response(body, { headers: {
    "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store", "Content-Security-Policy": "sandbox",
    "Content-Disposition": "attachment; filename*=UTF-8''" + encodeURIComponent(row.filename),
  } });
}

async function safeFile(file: File) {
  if (file.size > maxFile || !file.size) throw new CareError("El archivo debe tener contenido y pesar hasta 10 MB.");
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const signature = String.fromCharCode(...bytes);
  const extension: "pdf" | "jpg" | "png" | "webp" | "" = signature.startsWith("%PDF-") ? "pdf" : signature.startsWith("\xff\xd8\xff") ? "jpg" :
    signature.startsWith("\x89PNG\r\n\x1a\n") ? "png" :
    signature.startsWith("RIFF") && signature.slice(8) === "WEBP" ? "webp" : "";
  if (!extension) throw new CareError("Usá un PDF o una imagen JPG, PNG o WebP.");
  const filename = file.name.replace(/\.[^.]+$/, "").replace(/[^\p{L}\p{N} _.-]/gu, "_").slice(0, 140) || "comprobante";
  return { filename: filename + "." + extension, extension } as const;
}

type AccessChange = { action: "access"; id: string; revision: string; dni: string | null };
export async function changeCare(owner: string, cmd: Command | AccessChange | CopyCommand, file?: File) {
  return withWorkspaceWrite("elita:" + owner, async () => {
    await schema(true);
    const stored = await find({ owner });
    const rows = stored.map(row => expose(row));
    const record = cmd.action === "create" ? undefined : stored.find(row => row.id === cmd.id);
    const current = record && expose(record);
    if (cmd.action !== "create" && current?.revision !== cmd.revision) {
      throw new CareError("El registro cambió. Actualizá la vista antes de reintentar.", 409);
    }
    const revision = crypto.randomUUID();
    if (cmd.action === "access") {
      if (current?.kind !== "person" || current.archived) throw new CareError("Elegí una persona activa.");
      const portal: Access | null = cmd.dni ? await newAccess(cmd.dni) : null;
      const updated = await request<Stored>(records + "/" + cmd.id, { method: "PATCH", body: { portal, revision } });
      return { entry: expose(updated), link: portal ? cmd.id + "." + portal.token : null };
    }
    const previous = record && unpack(record);
    const oldKey = previous?.key;
    if (cmd.action === "copy") {
      if (!record?.attachment || oldKey || file || previous?.value.kind !== "document" || storageMode() !== "s3") {
        throw new CareError("Este archivo no está disponible para copiar a IDrive e2.");
      }
      const original = await protectedPocketBaseFile(name, record.id, record.attachment);
      file = new File([await new Response(original).arrayBuffer()], record.filename);
    } else {
      const error = validateChange(rows, cmd, !!file);
      if (error) throw new CareError(error);
    }
    if (cmd.action === "delete") {
      if (oldKey && storageMode() !== "s3") throw new CareError("Revisá la configuración de IDrive e2 antes de eliminar.", 503);
      await request(records + "/" + cmd.id, { method: "DELETE" });
      return { removed: cmd.id, warning: oldKey ? await cleanup(oldKey) : undefined };
    }
    const value = cmd.action === "copy" ? previous!.value : cmd.value;
    const payload = { revision, owner, data: oldKey ? { ...value, objectKey: oldKey } : value,
      person: value.kind === "person" ? "" : value.person,
      ...(value.kind === "person" && value.archived ? { portal: null } : {}) };
    let body: unknown = payload;
    let newKey: string | undefined;
    if (file && value.kind === "document") {
      const { filename, extension } = await safeFile(file);
      if (storageMode() !== "pocketbase" || oldKey) {
        newKey = await putObject(owner, value, extension, file, cmd.action === "copy");
        body = { ...payload, data: { ...value, objectKey: newKey }, filename,
          ...(record?.attachment && cmd.action !== "copy" ? { attachment: null } : {}) };
      } else {
        const form = new FormData();
        form.set("owner", owner);
        form.set("revision", revision);
        form.set("person", payload.person);
        form.set("data", JSON.stringify(value));
        form.set("filename", filename);
        form.set("attachment", file, "documento." + extension);
        body = form;
      }
    }
    const updated = await request<Stored>(current ? records + "/" + current.id : records, {
      method: current ? "PATCH" : "POST", body,
    }).catch(async error => {
      // A lost response can mean the write succeeded. Only roll back a known rejection.
      if (newKey && (error instanceof PocketBaseValidationError || missing(error))) await discardObject(newKey);
      throw error;
    });
    if (newKey && unpack(updated).key !== newKey) throw new CareError("Verificá el comprobante guardado.", 502);
    return { entry: expose(updated), warning: newKey && oldKey ? await cleanup(oldKey) : undefined };
  });
}

async function cleanup(key: string) {
  if (!await discardObject(key)) return "El registro se actualizó, pero quedó una copia privada en IDrive e2. Revisá los permisos de eliminación.";
}
