import { markReminderRunSuccessful } from "./push-reminder-store";
import { dispatchTaskReminders, getPushConfig, getScheduledVapidDetails } from "./task-push";

const intervalMs = 5 * 60_000;
let started = false;

export function startReminderScheduler() {
  if (started || getPushConfig()) return;
  started = true;

  async function run() {
    try {
      const vapidDetails = await getScheduledVapidDetails();
      if (!vapidDetails) return;

      const { failed } = await dispatchTaskReminders({ vapidDetails });
      if (failed) {
        console.error(`[recordatorios] Fallaron ${failed} envíos. Se reintentarán en la próxima ejecución.`);
      } else {
        await markReminderRunSuccessful();
      }
    } catch {
      console.error("[recordatorios] No se pudo completar la ejecución programada.");
    } finally {
      setTimeout(run, intervalMs).unref();
    }
  }

  setTimeout(run, 0).unref();
}
