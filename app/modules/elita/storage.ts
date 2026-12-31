import { createHash, randomUUID } from "node:crypto";
import { AwsClient } from "aws4fetch";
import type { Value } from "./model";

type Document = Extract<Value, { kind: "document" }>;
const folders = { salary: "recibos", social: "cargas-sociales", transfer: "transferencias" };
const types = { pdf: "application/pdf", jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export class CareError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

function config() {
  const endpoint = process.env.ELITA_S3_ENDPOINT?.trim();
  const region = process.env.ELITA_S3_REGION?.trim();
  const bucket = process.env.ELITA_S3_BUCKET?.trim();
  const accessKeyId = process.env.ELITA_S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.ELITA_S3_SECRET_ACCESS_KEY?.trim();
  if (![endpoint, region, bucket, accessKeyId, secretAccessKey].some(Boolean)) return null;
  if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey ||
      !/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket)) return false;
  const address = endpoint.includes("://") ? endpoint : "https://" + endpoint;
  const url = URL.canParse(address) && new URL(address);
  if (!url || url.protocol !== "https:" || url.username || url.password || url.search || url.hash ||
      url.pathname !== "/" || url.hostname.startsWith(bucket + ".")) return false;
  return { base: url.origin + "/" + bucket + "/", accessKeyId, secretAccessKey, region };
}

export function storageMode() {
  const settings = config();
  return settings === null ? "pocketbase" : settings ? "s3" : "invalid";
}

const invalid = () => new CareError("Revisá la configuración de IDrive e2. No se pudo acceder al archivo.", 503);
const unavailable = () => new CareError("No se pudo acceder al comprobante en IDrive e2. Intentá nuevamente.", 502);

async function objectRequest(key: string, method: "GET" | "PUT" | "DELETE", body?: ArrayBuffer, type?: string) {
  const settings = config();
  if (!settings) throw invalid();
  const client = new AwsClient({ ...settings, service: "s3", retries: 1 });
  const response = await client.fetch(settings.base + key, {
    method, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: {
      "X-Amz-Content-Sha256": createHash("sha256").update(body ? new Uint8Array(body) : "").digest("hex"),
      ...(type ? { "Content-Type": type, "Cache-Control": "private, no-store" } : {}),
    },
  }).catch(() => { throw unavailable(); });
  if (!response.ok) {
    await response.body?.cancel();
    throw unavailable();
  }
  return response;
}

// Never derive a path from a user-provided filename. A correction to a document's
// month or category must not change the location of an already stored object.
export function checkedKey(owner: string, person: string, key: unknown) {
  if (typeof key !== "string" || !key.startsWith(`personal/${owner}/${person}/`) ||
    !/^personal\/[a-zA-Z0-9]{15}\/[a-zA-Z0-9]{15}\/\d{4}\/\d{2}\/(recibos|cargas-sociales|transferencias)\/[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/.test(key)) {
    throw new CareError("Referencia de archivo inválida.", 502);
  }
  return key;
}

export async function readObject(key: string) {
  const response = await objectRequest(key, "GET");
  if (!response.body) throw unavailable();
  return response.body;
}

export async function discardObject(key: string) {
  try {
    await objectRequest(key, "DELETE");
    return true;
  } catch {
    // Never include document keys, signed headers or provider responses in logs.
    console.error("Elita: quedó pendiente la eliminación de un objeto privado de IDrive e2.");
    return false;
  }
}

export async function putObject(owner: string, doc: Document, extension: keyof typeof types, file: File, verify: boolean) {
  const folder = doc.month.replace("-", "/") + "/" + folders[doc.category];
  const key = checkedKey(owner, doc.person, `personal/${owner}/${doc.person}/${folder}/${randomUUID()}.${extension}`);
  const bytes = await file.arrayBuffer();
  await objectRequest(key, "PUT", bytes, types[extension]);
  if (verify) {
    try {
      const copy = await new Response(await readObject(key)).arrayBuffer();
      if (!Buffer.from(bytes).equals(Buffer.from(copy))) throw unavailable();
    } catch (error) {
      await discardObject(key);
      throw error;
    }
  }
  return key;
}
