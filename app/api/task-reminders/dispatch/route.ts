import { dispatchTaskReminders, getPushConfig, isReminderCronAuthorized } from "../../../lib/task-push";

export async function POST(request: Request) {
  const secret = process.env.REMINDER_CRON_SECRET;
  if (!secret || secret.length < 32 || !isReminderCronAuthorized(request.headers.get("Authorization"), secret)) {
    return new Response(null, { status: 401 });
  }

  const config = getPushConfig();
  if (!config) return Response.json({ error: "Web Push no está configurado." }, { status: 503 });

  try {
    const summary = await dispatchTaskReminders(config);
    return Response.json(summary, { status: summary.failed ? 503 : 200 });
  } catch {
    return Response.json({ error: "No se pudo ejecutar el envío de recordatorios." }, { status: 503 });
  }
}
