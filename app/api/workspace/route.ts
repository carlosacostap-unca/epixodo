import { forbidden } from "../../lib/access";
import { getPocketBaseWorkspace, savePocketBaseWorkspace } from "../../lib/pocketbase-server";
import { normalizeWorkspaceData } from "../../lib/workspace-codec";
import { getAuthenticatedUser } from "../../lib/auth";

export const dynamic = "force-dynamic";

function errorResponse(error: unknown) {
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
    return Response.json(workspace);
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
    const saved = await savePocketBaseWorkspace(user.id, workspace);
    return Response.json(saved);
  } catch (error) {
    return errorResponse(error);
  }
}
