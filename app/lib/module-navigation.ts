export const planningViews = ["subjects", "unassigned", "upcoming", "waiting", "completed", "calendar"] as const;

export const modules = [
  { id: "captura", label: "Captura", description: "Anotá algo por texto o voz y revisalo en Bandeja.", views: ["capture", "inbox"] },
  { id: "planificacion", label: "Planificación", description: "Organizá tus asuntos, tareas y fechas clave.", views: planningViews },
  { id: "agenda", label: "Agenda personal", description: "Definí tus objetivos y seguí tus horarios y lugares.", views: ["ideal-day", "locations"] },
  { id: "esperas", label: "Esperas", description: "Hacé seguimiento de las entregas y respuestas que esperás.", views: ["expectations"] },
  { id: "finanzas", label: "Finanzas", description: "Consultá tus saldos, movimientos y pagos pendientes.", views: ["finances"] },
  { id: "elita", label: "Personal al cuidado de Elita", description: "Organizá jornadas, pagos, comprobantes, licencias y cuotas por persona.", views: ["elita"] },
  { id: "nutricion", label: "Nutrición", description: "Planificá comidas, registrá consumos y prepará compras.", views: ["nutrition"] },
  { id: "bajo", label: "Bajo", description: "Aprendé a tocar el bajo con 30 minutos de práctica diaria.", views: ["bass"] },
  { id: "ingles", label: "Inglés", description: "Practicá 15 minutos al día con diálogos y conversaciones por voz con IA.", views: ["english"] },
  { id: "compania", label: "Compañía", description: "Conversá con la IA y retomá tus charlas.", views: ["companion"] },
  { id: "cierre-del-dia", label: "Cierre del día", description: "Revisá tu día con tres preguntas estoicas y volvé a tus respuestas.", views: ["daily-review"] },
] as const;

export const todayDestination = { id: "hoy", label: "Hoy", views: ["today"] } as const;
export const destinations = [todayDestination, ...modules];
export type WorkspaceView = (typeof destinations)[number]["views"][number];
export type LegacyWorkspaceView = Exclude<WorkspaceView, "finances" | "capture" | "inbox" | "daily-review" | "bass" | "english" | "elita">;

const viewSlugs: Partial<Record<WorkspaceView, string>> = {
  inbox: "bandeja",
  calendar: "calendario",
  upcoming: "proximas",
  unassigned: "sin-asunto",
  waiting: "esperando",
  completed: "completadas",
  locations: "ubicaciones",
};

export function workspaceHref(view: WorkspaceView, subjectId?: string) {
  const destination = destinations.find(({ views }) => views.some((item) => item === view));
  if (!destination) throw new Error(`Unknown workspace view: ${view}`);

  const params = new URLSearchParams();
  const slug = viewSlugs[view];
  if (slug) params.set("vista", slug);
  if (view === "subjects" && subjectId) params.set("asunto", subjectId);
  const query = params.toString();
  return `/${destination.id}${query ? `?${query}` : ""}`;
}

export function inboxHref(entryId?: string) {
  return workspaceHref("inbox") + (entryId ? "&" + new URLSearchParams({ entrada: entryId }) : "");
}

export function resolveWorkspaceView<View extends WorkspaceView>(
  views: readonly [View, ...View[]],
  slug: string | string[] | undefined,
): View {
  return views.find((view) => viewSlugs[view] === slug) ?? views[0];
}
