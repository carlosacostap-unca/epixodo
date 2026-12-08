"use server";

import { cookies } from "next/headers";
import { getAuthenticatedUser } from "./auth";
import { USER_VIEW_COOKIE, type AccountView } from "./auth-core";

export async function changeAccountView(owner: string, view: AccountView) {
  const user = await getAuthenticatedUser();
  if (!user?.admin || user.id !== owner) return "La sesión cambió. Actualizá la página.";
  if (view !== "admin" && view !== "user") return "Elegí una vista válida.";

  const cookieStore = await cookies();
  if (view === "user") {
    cookieStore.set(USER_VIEW_COOKIE, user.id, {
      httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
    });
  } else {
    cookieStore.delete(USER_VIEW_COOKIE);
  }
  return null;
}
