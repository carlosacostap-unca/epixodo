import { getAuthenticatedUser } from "../../lib/auth";
import { commandSchema, copyCommand, maxFile } from "../../modules/elita/model";
import { accessCommand } from "../../modules/elita/portal";
import { changeCare, download, listCare, CareError } from "../../modules/elita/store";

import { storageMode } from "../../modules/elita/storage";

export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const user = await getAuthenticatedUser();
  try {
    if (!user) throw new CareError("Iniciá sesión.", 401);
    if (!user.policy.areas.includes("workspace") || request.headers.get("X-Workspace-Owner") !== user.id) {
      throw new CareError("No tenés acceso. Revisá tu sesión.", 403);
    }
    const grant = { owner: user.id };
    const headers = { "Cache-Control": "private, no-store" };
    if (request.method === "GET") {
      const id = new URL(request.url).searchParams.get("file");
      if (id) return await download(grant, id);
      return Response.json({ rows: await listCare(grant), storage: storageMode() }, { headers });
    }
    if (Number(request.headers.get("content-length")) > maxFile + 65536) throw new CareError("El archivo supera los 10 MB.", 413);
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) throw new CareError("Formato inválido.", 415);
    const form = await request.formData().catch(() => null);
    const raw = form?.get("command");
    const file = form?.get("file");
    if (typeof raw !== "string" || raw.length > 16000) throw new CareError("Revisá los datos del formulario.");
    let input: unknown;
    try { input = JSON.parse(raw); } catch { throw new CareError("Datos inválidos."); }
    const parsed = commandSchema.or(accessCommand).or(copyCommand).safeParse(input);
    if (!parsed.success) throw new CareError("Revisá los campos obligatorios, las fechas y los importes.");
    return Response.json(await changeCare(user.id, parsed.data, file instanceof File ? file : undefined), { headers });
  } catch (error) {
    const known = error instanceof CareError;
    return Response.json({ error: known ? error.ownerMessage ?? error.message : "No se pudo completar la operación. Actualizá antes de reintentar." },
      { status: known ? error.status : 502, headers: { "Cache-Control": "no-store" } });
  }
}

export const GET = handle;
export const POST = handle;
