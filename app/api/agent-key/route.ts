import { getAuthenticatedUser } from "../../lib/auth";
import { revokeKey, rotateKey, usersPath } from "../../lib/access-store";
import { selectedGrants, validPolicy } from "../../lib/access";
import { pocketBaseRequest } from "../../lib/pocketbase-server";

async function manage(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return Response.json({ error: "Iniciá sesión." }, { status: 401 });
  if (request.method === "POST" && !user.agentSelection.length) {
    return Response.json({ error: "Tu agente necesita al menos una herramienta habilitada." }, { status: 403 });
  }
  // Require an explicit same-origin JSON request tied to the current session.
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      request.headers.get("X-Workspace-Owner") !== user.id) {
    return Response.json({ error: "La sesión cambió. Volvé a abrir Mi agente MCP." }, { status: 409 });
  }
  try {
    if (request.method === "PATCH") {
      const body = await request.json().catch(() => null);
      const selection = { areas: user.policy.areas, tools: body?.tools };
      if (!validPolicy(selection) || (!user.admin && selection.tools.some((id) => !user.policy.tools.includes(id)))) {
        return Response.json({ error: "Revisá las acciones autorizadas para tu cuenta." }, { status: 400 });
      }
      // Administrators may extend only their own agent grants, within their existing areas.
      const authorized = [...new Set([...user.policy.tools, ...selection.tools])];
      const saved = await pocketBaseRequest<{ agent_selection?: unknown }>(`${usersPath}/${encodeURIComponent(user.id)}`, {
        method: "PATCH", body: { agent_selection: selection.tools,
          ...(user.admin && authorized.length > user.policy.tools.length ? { agent_tools: authorized } : {}) },
      });
      if (!Array.isArray(saved.agent_selection)) throw new Error("Missing agent selection");
      return Response.json({ tools: selectedGrants(selection, saved.agent_selection) }, { headers: { "Cache-Control": "no-store" } });
    }
    if (request.method === "DELETE") {
      await revokeKey(user.id);
      return new Response(null, { status: 204 });
    }
    const token = await rotateKey(user.id);
    return Response.json({ token }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    const target = request.method === "PATCH" ? "las acciones" : "la clave";
    return Response.json({ error: `No se pudo actualizar ${target}. Volvé a intentarlo.` }, { status: 503 });
  }
}
export const POST = manage;
export const PATCH = manage;
export const DELETE = manage;
