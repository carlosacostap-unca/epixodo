import { forbidden } from "../../../lib/access";
import { getAuthenticatedUser } from "../../../lib/auth";
import { sendCompanionMessage } from "../../../lib/companion-message-service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return Response.json({ error: "Necesitás iniciar sesión." }, { status: 401 });
  const owner = request.headers.get("X-Workspace-Owner");
  if (!user.policy.areas.includes("companion") || (owner && owner !== user.id)) return forbidden();
  const payload = (await request.json().catch(() => null)) as { conversationId?: unknown; content?: unknown } | null;
  return sendCompanionMessage(user.id, payload);
}
