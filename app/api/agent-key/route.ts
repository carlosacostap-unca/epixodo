import { getAuthenticatedUser } from "../../lib/auth";
import { revokeKey, rotateKey } from "../../lib/access-store";

async function manage(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return Response.json({ error: "Iniciá sesión." }, { status: 401 });
  if (request.method === "POST" && !user.policy.tools.length) {
    return Response.json({ error: "Tu agente necesita al menos una herramienta habilitada." }, { status: 403 });
  }
  // Both operations require an explicit same-origin JSON request.
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("X-Workspace-Owner") !== user.id) {
    return Response.json({ error: "La sesión cambió. Volvé a abrir Mi agente MCP." }, { status: 409 });
  }
  try {
    if (request.method === "DELETE") {
      await revokeKey(user.id);
      return new Response(null, { status: 204 });
    }
    const token = await rotateKey(user.id);
    return Response.json({ token }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "No se pudo actualizar la clave. Volvé a intentarlo." }, { status: 503 });
  }
}
export const POST = manage;
export const DELETE = manage;
