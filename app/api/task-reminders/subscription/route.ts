import { forbidden } from "../../../lib/access";
import { cookies } from "next/headers";
import { getAuthenticatedUser } from "../../../lib/auth";
import {
  getPushDevice, pushDeviceCookie, pushDeviceCookieOptions, removePushDevice, savePushDevice,
} from "../../../lib/push-reminder-store";
import { getSubscriptionVapidDetails, parseBrowserSubscription, parseReminderZone } from "../../../lib/task-push";

const responseHeaders = { "Cache-Control": "no-store" };

function reply(data: unknown, status = 200) {
  return Response.json(data, { status, headers: responseHeaders });
}

async function manageSubscription(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return reply({ error: "Necesitás iniciar sesión." }, 401);
  if (!user.policy.areas.includes("workspace")) return forbidden();
  if (request.headers.get("X-Workspace-Owner") !== user.id) {
    return reply({ error: "La sesión cambió. Volvé a abrir la pantalla de recordatorios." }, 409);
  }

  try {
    const cookieStore = await cookies();
    const key = cookieStore.get(pushDeviceCookie)?.value;
    if (request.method === "DELETE") {
      await removePushDevice(key, user.id);
      cookieStore.set(pushDeviceCookie, "", { ...pushDeviceCookieOptions, maxAge: 0 });
      return new Response(null, { status: 204, headers: responseHeaders });
    }

    const vapidDetails = await getSubscriptionVapidDetails();
    if (request.method === "GET") {
      const device = vapidDetails ? await getPushDevice(key) : null;
      return reply({ publicKey: vapidDetails?.publicKey ?? null, enabled: device?.owner === user.id });
    }

    if (!vapidDetails) return reply({ error: "El servidor todavía no está configurado para enviar recordatorios." }, 503);
    const payload = await request.json().catch(() => null);
    const subscription = parseBrowserSubscription(payload?.subscription);
    const zone = parseReminderZone(payload?.timeZone);
    if (!subscription || !zone) {
      return reply({ error: "El navegador no generó una suscripción compatible. Probá en Chrome." }, 400);
    }

    const saved = await savePushDevice(user.id, subscription, zone, key);
    if (!saved) return reply({ error: "No se pudo vincular esta suscripción. Desactivá los avisos y volvé a activarlos." }, 409);
    cookieStore.set(pushDeviceCookie, saved, pushDeviceCookieOptions);
    return new Response(null, { status: 204, headers: responseHeaders });
  } catch {
    return reply({ error: "No se pudo conectar con el servicio de recordatorios. Probá de nuevo." }, 503);
  }
}

export const GET = manageSubscription;
export const PUT = manageSubscription;
export const DELETE = manageSubscription;
