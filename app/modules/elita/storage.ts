import { createHash, randomUUID } from "node:crypto";
import { AwsClient } from "aws4fetch";
import type { Value } from "./model";

type Document = Extract<Value, { kind: "document" }>;
const folders = { salary: "recibos", social: "cargas-sociales", transfer: "transferencias" };
const types = { pdf: "application/pdf", jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export class CareError extends Error {
  status: number;
  ownerMessage?: string;
  constructor(message: string, status = 400, ownerMessage?: string) {
    super(message);
    this.status = status;
    this.ownerMessage = ownerMessage;
  }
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
const unavailable = (detail?: string) => new CareError(
  "No se pudo acceder al comprobante en IDrive e2. Intentá nuevamente.", 502, detail,
);

// Only show known error codes to the owner. XML messages can include signed
// headers, object keys and credential identifiers.
const hints = new Map([
  ["AccessDenied", "Revisá los permisos de la clave para este bucket."],
  ["InvalidAccessKeyId", "IDrive no reconoce la clave de acceso. Revisá la clave y el endpoint."],
  ["SignatureDoesNotMatch", "Revisá la clave secreta, la región y el endpoint."],
  ["AuthorizationHeaderMalformed", "Revisá la región de firma y el endpoint del bucket."],
  ["PermanentRedirect", "Usá el endpoint regional del bucket."],
  ["RequestTimeTooSkewed", "Sincronizá el reloj del servidor."],
  ["NoSuchBucket", "Revisá el nombre del bucket y el endpoint."],
  ["NoSuchKey", "El archivo no está en el bucket configurado."],
  ["MissingContentLength", "El servidor no recibió el tamaño del archivo."],
  ["QuotaExceeded", "Revisá el espacio disponible en la cuenta."],
]);

async function providerError(response: Response, method: string) {
  const reader = response.body?.getReader();
  let xml = "";
  if (reader) {
    try {
      const decoder = new TextDecoder();
      while (xml.length < 4096) {
        const { value, done } = await reader.read();
        if (done) break;
        xml += decoder.decode(value.subarray(0, 4096));
        if (xml.includes("</Code>")) break;
      }
    } catch { /* The HTTP status is still available. */ }
    finally { await reader.cancel().catch(() => {}); }
  }
  const code = xml.match(/<Code>\s*([A-Za-z0-9]+)\s*<\/Code>/)?.[1] ?? "";
  const hint = hints.get(code);
  const reason = hint ? " · " + code : "";
  const action = hint ?? (response.status === 403 ? "Revisá los permisos y la región del bucket." : "Intentá nuevamente.");
  return unavailable(`IDrive e2 (${method} ${response.status}${reason}). ${action}`);
}

function connectionError(error: unknown) {
  const cause = error instanceof Error ? error.cause : undefined;
  const code = cause && typeof cause === "object" && "code" in cause ? cause.code : null;
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    return unavailable("El servidor no pudo resolver el dominio de IDrive e2. Revisá el endpoint y el DNS.");
  }
  if (code === "UND_ERR_CONNECT_TIMEOUT" || (error instanceof Error && error.name === "TimeoutError")) {
    return unavailable("La conexión con IDrive e2 tardó demasiado. Intentá nuevamente.");
  }
  return unavailable("No se pudo conectar con IDrive e2. Revisá el endpoint HTTPS y la conexión del servidor.");
}

async function objectRequest(key: string, method: "GET" | "PUT" | "DELETE", body?: ArrayBuffer, type?: string) {
  const settings = config();
  if (!settings) throw invalid();
  const client = new AwsClient({ ...settings, service: "s3", retries: 1 });
  const response = await client.fetch(settings.base + key, {
    method, body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: {
      "X-Amz-Content-Sha256": createHash("sha256").update(body ? new Uint8Array(body) : "").digest("hex"),
      // Next.js rebuilds signed Requests from a stream. S3 can reject chunked
      // PUTs, so preserve the byte length of the exact buffer we signed.
      ...(body ? { "Content-Length": String(body.byteLength) } : {}),
      ...(type ? { "Content-Type": type, "Cache-Control": "private, no-store" } : {}),
    },
  }).catch(error => { throw connectionError(error); });
  if (!response.ok) throw await providerError(response, method);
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
