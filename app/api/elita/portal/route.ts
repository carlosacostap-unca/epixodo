import { cookies } from "next/headers";
import { cookieName, loginSchema, sessionLifetime } from "../../../modules/elita/portal";
import { CareError, download, listCare, signIn, viewer } from "../../../modules/elita/store";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const options = { httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production", path: "/api/elita/portal" };

async function handle(request: Request) {
  try {
    const id = request.headers.get("X-Elita-Person");
    if (!id || !/^[a-zA-Z0-9]{15}$/.test(id)) throw new CareError("Usá tu enlace personal.", 403);
    const jar = await cookies();
    if (request.method === "DELETE") {
      jar.set(cookieName, "", { ...options, maxAge: 0 });
      return new Response(null, { status: 204, headers });
    }
    if (request.method === "POST") {
      const input = loginSchema.safeParse(await request.json().catch(() => null));
      const session = input.success && input.data.id === id && await signIn(input.data);
      if (!session) throw new CareError("Revisá tu DNI y tu enlace. Si hubo varios intentos, esperá 15 minutos.", 401);
      jar.set(cookieName, session, { ...options, maxAge: sessionLifetime });
      return Response.json({ ok: true }, { headers });
    }
    const grant = await viewer(jar.get(cookieName)?.value || "", id);
    if (!grant) throw new CareError("Ingresá nuevamente con tu enlace.", 401);
    const file = new URL(request.url).searchParams.get("file");
    if (file) return await download(grant, file);
    const rows = await listCare(grant);
    return Response.json({ rows }, { headers });
  } catch (error) {
    const known = error instanceof CareError;
    return Response.json({ error: known ? error.message : "No se pudo consultar tu legajo. Intentá de nuevo." },
      { status: known ? error.status : 502, headers });
  }
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
