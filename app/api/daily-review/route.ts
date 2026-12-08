import { forbidden } from "../../lib/access";
import { getAuthenticatedUser } from "../../lib/auth";
import { parseReviewAnswers } from "../../lib/daily-review";
import { deleteReview, listReviewDates, readReview, saveReview } from "../../lib/daily-review-store";
import { isValidDateOnly } from "../../lib/tasks";

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return error("Iniciá sesión para leer tus cierres.", 401);
  if (!user.policy.areas.includes("journal")) return forbidden();
  const date = new URL(request.url).searchParams.get("date");
  if (!isValidDateOnly(date)) return error("Elegí una fecha válida.", 400);
  try {
    const [review, dates] = await Promise.all([readReview(user.id, date), listReviewDates(user.id)]);
    return Response.json({ review, dates }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return error("No se pudo cargar el cierre. Volvé a intentarlo.", 502);
  }
}

export async function PUT(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return error("Iniciá sesión para guardar tu cierre.", 401);
  if (!user.policy.areas.includes("journal")) return forbidden();
  const date = new URL(request.url).searchParams.get("date");
  if (!isValidDateOnly(date)) return error("Elegí una fecha válida.", 400);
  const answers = parseReviewAnswers(await request.json().catch(() => null));
  if (!answers) return error("Escribí al menos una respuesta de hasta 10.000 caracteres.", 400);
  try {
    await saveReview(user.id, date, answers);
    return Response.json({ answers });
  } catch {
    return error("No se pudo guardar el cierre. Volvé a intentarlo.", 502);
  }
}

export async function DELETE(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return error("Iniciá sesión para eliminar el cierre.", 401);
  if (!user.policy.areas.includes("journal")) return forbidden();
  const date = new URL(request.url).searchParams.get("date");
  if (!isValidDateOnly(date)) return error("Elegí una fecha válida.", 400);
  try {
    await deleteReview(user.id, date);
    return new Response(null, { status: 204 });
  } catch {
    return error("No se pudo eliminar el cierre.", 502);
  }
}
