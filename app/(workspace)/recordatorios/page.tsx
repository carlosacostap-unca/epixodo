import { redirect } from "next/navigation";
import PushReminderSettings from "../../components/push-reminder-settings";
import ui from "../../components/workspace-screen.module.css";
import { getPageUser } from "../../lib/auth";
import { reminderHour } from "../../lib/task-push";

export default async function RemindersPage() {
  const user = await getPageUser();
  if (!user) redirect("/");
  if (!user.policy.areas.includes("workspace")) redirect("/");

  return (
    <main className={ui.screen}>
      <div className="mx-auto max-w-3xl">
        <header className={`${ui.header} pb-4`}>
          <h1 className={ui.title}>Recordatorios</h1>
        </header>
        <section aria-labelledby="task-notifications" className={`${ui.panel} grid gap-5 p-5 sm:p-7`}>
          <div className="grid gap-3 sm:grid-cols-[8.5rem_1fr] sm:items-center">
            <div className="font-mono text-3xl leading-none font-semibold tabular-nums text-(--accent)">
              {String(reminderHour).padStart(2, "0")}:00
            </div>
            <div className="grid gap-1">
              <h2 id="task-notifications" className={ui.panelTitle}>Tus tareas de hoy</h2>
              <p className="text-sm leading-relaxed text-(--workspace-muted)">
                Recibí un aviso si tenés tareas pendientes para hacer ese día o que vencen ese día. Usamos la zona horaria de este dispositivo al activar los avisos.
              </p>
            </div>
          </div>
          <div className="border-t border-(--workspace-border) pt-4">
            <p className="mb-3 text-sm text-(--workspace-muted)">Al activar los avisos, también vas a recibir los recordatorios que programes en tareas, eventos, pagos y esperas.</p>
            <PushReminderSettings owner={user.id} />
          </div>
        </section>
        <p className="mt-4 text-sm text-(--workspace-muted) [@media(display-mode:standalone)]:hidden">
          En Chrome para Android, abrí el menú ⋮ y elegí «Instalar y crear acceso directo» para instalar Epixodo.
        </p>
      </div>
    </main>
  );
}
