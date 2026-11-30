export async function register() {
  if (
    process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PHASE === "phase-production-build" || process.env.EPIXODO_BACKGROUND_TASKS !== "1"
  ) return;

  const { startReminderScheduler } = await import("./app/lib/task-reminder-scheduler");
  startReminderScheduler();
}
