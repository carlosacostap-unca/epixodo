import { z } from "zod";
import { getAuthenticatedUser } from "../../lib/auth";
import { isValidDateOnly } from "../../lib/tasks";
import { goal, lessons, lessonVersion } from "../../modules/bass/course";
import { validReport, type PracticeReport } from "../../modules/bass/evaluation";
import { history, readProgress, savePractice } from "../../modules/bass/store";

const practice = z.strictObject({
  session_key: z.uuid(),
  practice_date: z.string().refine(isValidDateOnly),
  lesson_id: z.string().max(80),
  lesson_version: z.number().int(),
  active_seconds: z.number().int().min(1).max(goal),
  tempo_bpm: z.number().int().min(40).max(200),
  assessment: z.enum(["pending", "review", "learned"]),
  notes: z.string().max(1000).trim(),
  practice_report: z.custom<PracticeReport>(value => typeof value === "object" && value !== null).nullish(),
});

function respond(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function authorized(request: Request, action: (owner: string) => Promise<Response>) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return respond({ error: "Iniciá sesión para practicar." }, 401);
    const expected = request.headers.get("X-Workspace-Owner");
    if (!user.policy.areas.includes("workspace") || (expected && expected !== user.id)) {
      return respond({ error: "No tenés acceso a esta práctica." }, 403);
    }
    return await action(user.id);
  } catch {
    return respond({ error: "No se pudo sincronizar la práctica. Volvé a intentarlo." }, 502);
  }
}

export async function GET(request: Request) {
  return authorized(request, async owner => {
    const params = new URL(request.url).searchParams;
    const date = params.get("date");
    if (!isValidDateOnly(date)) return respond({ error: "Revisá la fecha." }, 400);
    const page = Number(params.get("page") ?? 1);
    if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) return respond({ error: "Página inválida." }, 400);
    const summary = await readProgress(owner, date);
    if (params.get("summary") === "1") {
      return respond({ date, started: summary.total > 0, today: summary.today, recommendation: summary.recommendation,
        learned: summary.learned.length, total: lessons.length, goal });
    }
    return respond({ summary, history: await history(owner, page) });
  });
}

export async function PUT(request: Request) {
  return authorized(request, async owner => {
    const parsed = practice.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const labels: Record<string, string> = {
        active_seconds: "la duración de la sesión", tempo_bpm: "el tempo de 40 a 200 BPM", notes: "las notas de hasta 1.000 caracteres",
        assessment: "la autoevaluación", practice_date: "la fecha de práctica", session_key: "la clave de sesión",
      };
      return respond({ error: "Revisá " + (labels[String(parsed.error.issues[0].path[0])] ?? "los datos de la práctica") + "." }, 400);
    }
    const data = parsed.data;
    const lesson = lessonVersion(data.lesson_id, data.lesson_version);
    if (!lesson) {
      return respond({ error: "La lección o su versión no existe." }, 400);
    }
    if (data.practice_report != null && !validReport(data.practice_report,lesson)) {
      return respond({ error: "Revisá el informe de la práctica." }, 400);
    }
    const result = await savePractice(owner, data);
    if (result === "schema") return respond({ error: "El servidor aún no admite informes. Podés quitar el informe y guardar la sesión." }, 400);
    if (result === "duration") return respond({ error: "Superaste el tiempo restante de la lección. Revisá tu historial." }, 400);
    if (result === "conflict") return respond({ error: "Esta sesión ya se guardó con otros datos. Revisá tu historial." }, 409);
    return respond({ saved: true });
  });
}
