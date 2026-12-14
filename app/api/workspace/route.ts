import { forbidden } from "../../lib/access";
import { getPocketBaseWorkspace, PocketBaseValidationError, savePocketBaseWorkspace } from "../../lib/pocketbase-server";
import { normalizeWorkspaceData } from "../../lib/workspace-codec";
import { getAuthenticatedUser } from "../../lib/auth";
import { withWorkspaceWrite, workspaceTag } from "../../lib/workspace-write";

export const dynamic = "force-dynamic";

function errorResponse(error: unknown) {
  if (error instanceof PocketBaseValidationError) {
    const { method, collection, fields } = error;
    console.error("Workspace PocketBase 400", { method, collection, fields });
    const message = collection === "finance_accounts" && fields.opening_balance_minor
      ? "PocketBase rechazó el saldo inicial de una cuenta. Conservá los cambios pendientes y revisá la configuración de Finanzas."
      : "PocketBase rechazó un registro. La sincronización puede haber quedado incompleta.";
    return Response.json({ error: message }, { status: 422 });
  }
  const message = error instanceof Error ? error.message : "Unexpected PocketBase error.";
  return Response.json({ error: message }, { status: 500 });
}

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return Response.json({ error: "Necesitás iniciar sesión." }, { status: 401 });
    }
    if (!user.policy.areas.includes("workspace")) return forbidden();
    const owner = request.headers.get("X-Workspace-Owner");
    if (owner && owner !== user.id) {
      return Response.json({ error: "La sesión del espacio cambió." }, { status: 409 });
    }

    const workspace = await getPocketBaseWorkspace(user.id);
    return Response.json(workspace, { headers: { ETag: workspaceTag(workspace) } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return Response.json({ error: "Necesitás iniciar sesión." }, { status: 401 });
    }
    if (!user.policy.areas.includes("workspace")) return forbidden();
    const owner = request.headers.get("X-Workspace-Owner");
    if (owner && owner !== user.id) {
      return Response.json({ error: "La sesión del espacio cambió." }, { status: 409 });
    }

    const workspace = normalizeWorkspaceData(await request.json());
    const expected = request.headers.get("If-Match");
    return await withWorkspaceWrite(user.id, async () => {
      if (expected && expected !== workspaceTag(await getPocketBaseWorkspace(user.id))) {
        return Response.json({ error: "El espacio cambió. Reintentá la sincronización para combinar los cambios." }, { status: 412 });
      }
      return Response.json(await savePocketBaseWorkspace(user.id, workspace));
    });
  } catch (error) {
    return errorResponse(error);
  }
}
