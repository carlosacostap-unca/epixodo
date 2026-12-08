import { cookies } from "next/headers";
import { USER_VIEW_COOKIE } from "../../../lib/auth-core";
import { SESSION_COOKIE_NAME } from "../../../lib/auth";
import { pushDeviceCookie, pushDeviceCookieOptions, removePushDevice } from "../../../lib/push-reminder-store";

export async function POST() {
  const cookieStore = await cookies();
  cookieStore.delete(USER_VIEW_COOKIE);
  const pushDeviceKey = cookieStore.get(pushDeviceCookie)?.value;
  if (pushDeviceKey) {
    await removePushDevice(pushDeviceKey).catch(() => {
      console.error("No se pudo desvincular el dispositivo al cerrar sesión.");
    });
    cookieStore.set(pushDeviceCookie, "", { ...pushDeviceCookieOptions, maxAge: 0 });
  }
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });

  return new Response(null, { status: 204 });
}
