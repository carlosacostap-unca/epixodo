import { getAuthenticatedUser } from "../../lib/auth";
import { forbidden, policyFields, validPolicy } from "../../lib/access";
import { account, usersPath } from "../../lib/access-store";
import { pocketBaseRequest } from "../../lib/pocketbase-server";

async function manage(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return Response.json({ error: "Iniciá sesión." }, { status: 401 });
  if (user.view !== "admin") return forbidden();
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return Response.json({ error: "Se requiere JSON." }, { status: 415 });
  }
  const body = await request.json().catch(() => null);
  if (!validPolicy(body?.policy)) {
    return Response.json({ error: "Cada herramienta del agente requiere el permiso de su área." }, { status: 400 });
  }
  const fields = policyFields(body.policy);
  if (body.name !== undefined && (typeof body.name !== "string" || body.name.length > 150)) {
    return Response.json({ error: "El nombre admite hasta 150 caracteres." }, { status: 400 });
  }
  const create = request.method === "POST";
  let target = usersPath;
  let payload: Record<string, unknown> = fields;
  if (create) {
    if (typeof body.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
        typeof body.password !== "string" || body.password.length < 8 || body.password.length > 72 ||
        typeof body.name !== "string" || body.name.length > 150) {
      return Response.json({ error: "Revisá el email, el nombre y la contraseña de 8 a 72 caracteres." }, { status: 400 });
    }
    payload = { ...fields, name: body.name.trim(), email: body.email.trim().toLowerCase(), password: body.password, passwordConfirm: body.password };
  } else {
    if (typeof body.id !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(body.id)) {
      return Response.json({ error: "Cuenta inválida." }, { status: 400 });
    }
    target += "/" + body.id;
    if (typeof body.name === "string") payload = { ...fields, name: body.name.trim() };
  }
  try {
    const result = await pocketBaseRequest<Parameters<typeof account>[0]>(target, { method: request.method, body: payload });
    return Response.json(account(result), { status: create ? 201 : 200, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const conflict = error instanceof Error && error.message.startsWith("PocketBase 400:");
    return Response.json({ error: conflict ? "Revisá los datos. El correo puede estar en uso." : "No se pudo guardar la cuenta." }, { status: conflict ? 400 : 502 });
  }
}
export const POST = manage;
export const PATCH = manage;
