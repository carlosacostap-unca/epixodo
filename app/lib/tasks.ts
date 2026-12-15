import type { FinanceAccount, FinanceDuePayment, FinanceEntry } from "./finance";
import { expenseProperty, type ExpenseDetails } from "./expense-details";
import type { LocationEntry } from "./locations";
import type { IdealDayGoal } from "./ideal-day";
import type { ItemReminder } from "./item-reminders";
import type {
  NutritionFood,
  NutritionHydrationEntry,
  NutritionIntakeEntry,
  NutritionPlanItem,
  NutritionProfile,
  NutritionRecipe,
  NutritionShoppingList,
} from "./nutrition";

export type DateOnly = string;

export type TaskStatus = "pending" | "in_progress" | "waiting" | "completed";

export type TaskPriority = "low" | "normal" | "high";

export type FinanceEntrySuggestion = {
  type: "finance_entry";
  expense?: ExpenseDetails;
  kind: "income" | "expense";
  description: string;
  amountMinor: number;
  currency: string;
  category: string;
  date: DateOnly | null;
  origin: string;
  destination: string;
};

export type FinanceDuePaymentSuggestion = {
  type: "finance_due_payment";
  description: string;
  amountMinor: number;
  currency: string;
  category: string;
  dueDate: DateOnly | null;
};

export type TaskSuggestion = {
  type: "task";
  title: string;
  notes: string;
  priority: TaskPriority;
  hacerEl: DateOnly | null;
  venceEl: DateOnly | null;
  subjectName: string;
};

export type SubjectEventSuggestion = {
  type: "subject_event";
  kind: SubjectEventKind;
  description: string;
  date: DateOnly | null;
  subjectName: string;
};

export type LocationSuggestion = {
  type: "location";
  date: DateOnly | null;
  startTime: string;
  endTime: string;
  plannedLocation: string;
  actualLocation: string;
  notes: string;
};

export type NutritionHydrationSuggestion = {
  type: "nutrition_hydration";
  date: DateOnly | null;
  amountMl: number;
};

export type NutritionIntakeSuggestion = {
  type: "nutrition_intake";
  date: DateOnly | null;
  mealType: "breakfast" | "lunch" | "snack" | "dinner" | "other";
  description: string;
  quantityMilli: number;
  unitLabel: string;
  energyKcalMilli: number;
  proteinGramsMilli: number;
  carbsGramsMilli: number;
  fatGramsMilli: number;
  fiberGramsMilli: number;
};

export type ExpectationSuggestion = {
  type: "expectation";
  title: string;
  notes: string;
  expectedDate: DateOnly | null;
  quantity: number | null;
  source: string;
};

export type TaskAiSuggestion =
  | FinanceEntrySuggestion
  | FinanceDuePaymentSuggestion
  | TaskSuggestion
  | SubjectEventSuggestion
  | LocationSuggestion
  | NutritionHydrationSuggestion
  | NutritionIntakeSuggestion
  | ExpectationSuggestion;

export type SubjectHorizon =
  | "closure"
  | "working"
  | "short"
  | "medium"
  | "long"
  | "waiting_response"
  | "up_to_date"
  | "none";

export type Subject = {
  id: string;
  name: string;
  parentSubjectId: string | null;
  horizon: SubjectHorizon;
  createdAt: string;
  updatedAt: string;
};

export type SubjectDeliverable = {
  id: string;
  subjectId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
};

export type SubjectDeliverableDraft = Pick<SubjectDeliverable, "name" | "description">;

export type SubjectPhase = {
  id: string;
  subjectId: string;
  name: string;
  plannedStart: DateOnly | null;
  executedStart: DateOnly | null;
  plannedEnd: DateOnly | null;
  executedEnd: DateOnly | null;
  order: number;
  createdAt: string;
  updatedAt: string;
};

export type SubjectPhaseDraft = Pick<SubjectPhase, "name"> &
  Partial<
    Pick<SubjectPhase, "plannedStart" | "executedStart" | "plannedEnd" | "executedEnd">
  >;

export type SubjectEventKind = "milestone" | "deadline" | "event";

export type SubjectEvent = {
  id: string;
  subjectId: string;
  phaseId: string | null;
  kind: SubjectEventKind;
  description: string;
  date: DateOnly;
  startTime: string | null;
  endTime: string | null;
  reminder?: ItemReminder | null;
  createdAt: string;
  updatedAt: string;
};

export type SubjectEventDraft = Pick<SubjectEvent, "kind" | "description" | "date"> & {
  phaseId?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  reminder?: ItemReminder | null;
};

export type Task = {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  subjectIds: string[];
  phaseId: string | null;
  deliverableId: string | null;
  parentTaskId: string | null;
  hacerEl: DateOnly | null;
  venceEl: DateOnly | null;
  reminder?: ItemReminder | null;
  priority: TaskPriority;
  aiSuggestion: TaskAiSuggestion | null;
  inboxReviewed?: true;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
};

export type TaskDraft = {
  title: string;
  notes?: string;
  status?: TaskStatus;
  subjectIds?: string[];
  phaseId?: string | null;
  deliverableId?: string | null;
  parentTaskId?: string | null;
  hacerEl?: DateOnly | null;
  venceEl?: DateOnly | null;
  reminder?: ItemReminder | null;
  priority?: TaskPriority;
  aiSuggestion?: TaskAiSuggestion | null;
};

export type WorkspaceData = {
  tasks: Task[];
  idealDayGoals: IdealDayGoal[];
  expectations: Expectation[];
  subjects: Subject[];
  deliverables: SubjectDeliverable[];
  phases: SubjectPhase[];
  subjectEvents: SubjectEvent[];
  financeAccounts: FinanceAccount[];
  financeEntries: FinanceEntry[];
  financeDuePayments: FinanceDuePayment[];
  nutritionProfile: NutritionProfile | null;
  nutritionFoods: NutritionFood[];
  nutritionRecipes: NutritionRecipe[];
  nutritionPlanItems: NutritionPlanItem[];
  nutritionIntakeEntries: NutritionIntakeEntry[];
  nutritionHydrationEntries: NutritionHydrationEntry[];
  nutritionShoppingLists: NutritionShoppingList[];
  locationEntries: LocationEntry[];
};

export type ExpectationStatus = "pending" | "occurred" | "not_occurred";

export type Expectation = {
  id: string;
  title: string;
  notes: string;
  expectedDate: DateOnly;
  reminder?: ItemReminder | null;
  quantity: number | null;
  source: string;
  status: ExpectationStatus;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExpectationDraft = Pick<Expectation, "title" | "expectedDate"> &
  Partial<Pick<Expectation, "notes" | "quantity" | "source" | "reminder">>;

export type TaskTreeItem = {
  task: Task;
  depth: number;
};

export const taskStatuses: { value: TaskStatus; label: string }[] = [
  { value: "pending", label: "Pendiente" },
  { value: "in_progress", label: "En curso" },
  { value: "waiting", label: "Esperando" },
  { value: "completed", label: "Completada" },
];

export const taskPriorities: { value: TaskPriority; label: string }[] = [
  { value: "low", label: "Baja" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "Alta" },
];

export const subjectHorizons: { value: SubjectHorizon; label: string }[] = [
  { value: "closure", label: "Cierre" },
  { value: "working", label: "Trabajando" },
  { value: "short", label: "Corto plazo" },
  { value: "medium", label: "Mediano plazo" },
  { value: "long", label: "Largo plazo" },
  { value: "waiting_response", label: "Esperando respuesta" },
  { value: "up_to_date", label: "Al día" },
  { value: "none", label: "Sin plazo" },
];

export function emptyWorkspace(): WorkspaceData {
  return {
    tasks: [],
    idealDayGoals: [],
    expectations: [],
    subjects: [],
    deliverables: [],
    phases: [],
    subjectEvents: [],
    financeAccounts: [],
    financeEntries: [],
    financeDuePayments: [],
    nutritionProfile: null,
    nutritionFoods: [],
    nutritionRecipes: [],
    nutritionPlanItems: [],
    nutritionIntakeEntries: [],
    nutritionHydrationEntries: [],
    nutritionShoppingLists: [],
    locationEntries: [],
  };
}

export function createId(prefix: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);

  return `${prefix}-${random}`;
}

export function getTodayDateOnly(date = new Date()): DateOnly {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function compareDateOnly(a: DateOnly, b: DateOnly): number {
  return a.localeCompare(b);
}

export function isValidDateOnly(value: unknown): value is DateOnly {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function normalizeTaskAiSuggestion(value: unknown): TaskAiSuggestion | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const candidate = value as Record<string, unknown>;
  const requiredText = (key: string) =>
    typeof candidate[key] === "string" && Boolean((candidate[key] as string).trim());
  const optionalDate = (key: string) =>
    candidate[key] === null || isValidDateOnly(candidate[key]);
  const positiveInteger = (key: string) =>
    Number.isSafeInteger(candidate[key]) && (candidate[key] as number) > 0;
  const nonNegativeInteger = (key: string) =>
    Number.isSafeInteger(candidate[key]) && (candidate[key] as number) >= 0;
  const clean = (key: string) => (candidate[key] as string).trim();

  switch (candidate.type) {
    case "finance_entry":
      if (!(["income", "expense"] as unknown[]).includes(candidate.kind) || !requiredText("description") ||
          !positiveInteger("amountMinor") || typeof candidate.currency !== "string" ||
          !/^[A-Z]{3}$/.test(candidate.currency) || typeof candidate.category !== "string" ||
          !optionalDate("date") || typeof candidate.origin !== "string" || typeof candidate.destination !== "string") return null;
      return { type: "finance_entry", kind: candidate.kind as "income" | "expense",
        currency: candidate.currency, date: candidate.date as DateOnly | null, amountMinor: candidate.amountMinor as number,
        ...expenseProperty(candidate.kind, candidate.amountMinor as number, candidate.expense),
        description: clean("description"), category: clean("category"), origin: clean("origin"),
        destination: clean("destination") } as FinanceEntrySuggestion;
    case "finance_due_payment":
      if (!requiredText("description") || !positiveInteger("amountMinor") || typeof candidate.currency !== "string" ||
          !/^[A-Z]{3}$/.test(candidate.currency) || typeof candidate.category !== "string" || !optionalDate("dueDate")) return null;
      return { ...candidate, type: "finance_due_payment", description: clean("description"), category: clean("category") } as FinanceDuePaymentSuggestion;
    case "task":
      if (!requiredText("title") || typeof candidate.notes !== "string" ||
          !(["low", "normal", "high"] as unknown[]).includes(candidate.priority) || !optionalDate("hacerEl") ||
          !optionalDate("venceEl") || typeof candidate.subjectName !== "string") return null;
      return { ...candidate, type: "task", title: clean("title"), notes: clean("notes"), subjectName: clean("subjectName") } as TaskSuggestion;
    case "subject_event":
      if (!(["milestone", "deadline"] as unknown[]).includes(candidate.kind) || !requiredText("description") ||
          !optionalDate("date") || typeof candidate.subjectName !== "string") return null;
      return { ...candidate, type: "subject_event", description: clean("description"), subjectName: clean("subjectName") } as SubjectEventSuggestion;
    case "location":
      if (!optionalDate("date") || typeof candidate.startTime !== "string" || typeof candidate.endTime !== "string" ||
          !requiredText("plannedLocation") || typeof candidate.actualLocation !== "string" || typeof candidate.notes !== "string") return null;
      return { ...candidate, type: "location", plannedLocation: clean("plannedLocation"), actualLocation: clean("actualLocation"), notes: clean("notes") } as LocationSuggestion;
    case "nutrition_hydration":
      if (!optionalDate("date") || !positiveInteger("amountMl")) return null;
      return candidate as NutritionHydrationSuggestion;
    case "nutrition_intake":
      if (!optionalDate("date") || !(["breakfast", "lunch", "snack", "dinner", "other"] as unknown[]).includes(candidate.mealType) ||
          !requiredText("description") || !positiveInteger("quantityMilli") || !requiredText("unitLabel") ||
          !["energyKcalMilli", "proteinGramsMilli", "carbsGramsMilli", "fatGramsMilli", "fiberGramsMilli"].every(nonNegativeInteger)) return null;
      return { ...candidate, type: "nutrition_intake", description: clean("description"), unitLabel: clean("unitLabel") } as NutritionIntakeSuggestion;
    case "expectation":
      if (!requiredText("title") || typeof candidate.notes !== "string" || !optionalDate("expectedDate") ||
          !(candidate.quantity === null || positiveInteger("quantity")) || typeof candidate.source !== "string") return null;
      return { ...candidate, type: "expectation", title: clean("title"), notes: clean("notes"), source: clean("source") } as ExpectationSuggestion;
    default:
      return null;
  }
}

export function createExpectation(draft: ExpectationDraft, now = new Date()): Expectation | null {
  if (!draft.title.trim() || !isValidDateOnly(draft.expectedDate) ||
      !(draft.quantity === undefined || draft.quantity === null || (Number.isSafeInteger(draft.quantity) && draft.quantity > 0))) return null;
  const timestamp = now.toISOString();
  return { id: createId("expectation"), title: draft.title.trim(), notes: draft.notes?.trim() ?? "",
    expectedDate: draft.expectedDate, quantity: draft.quantity ?? null, source: draft.source?.trim() ?? "",
    ...(draft.reminder ? { reminder: draft.reminder } : {}),
    status: "pending", resolvedAt: null, createdAt: timestamp, updatedAt: timestamp };
}

export function patchExpectation(expectation: Expectation, patch: Partial<ExpectationDraft>, now = new Date()): Expectation | null {
  const next = { ...expectation, ...patch, title: patch.title?.trim() ?? expectation.title,
    notes: patch.notes?.trim() ?? expectation.notes, source: patch.source?.trim() ?? expectation.source,
    updatedAt: now.toISOString() };
  return next.title && isValidDateOnly(next.expectedDate) &&
    (next.quantity === null || (Number.isSafeInteger(next.quantity) && next.quantity > 0)) ? next : null;
}

export function setExpectationStatus(expectation: Expectation, status: ExpectationStatus, now = new Date()): Expectation {
  const timestamp = now.toISOString();
  return { ...expectation, status, resolvedAt: status === "pending" ? null : timestamp, updatedAt: timestamp };
}

export function sortedExpectations(expectations: Expectation[]): Expectation[] {
  const statusOrder: Record<ExpectationStatus, number> = { pending: 0, not_occurred: 1, occurred: 2 };
  return [...expectations].sort((a, b) => statusOrder[a.status] - statusOrder[b.status] ||
    a.expectedDate.localeCompare(b.expectedDate) || a.createdAt.localeCompare(b.createdAt));
}

export function isSubjectEventKind(value: unknown): value is SubjectEventKind {
  return value === "milestone" || value === "deadline" || value === "event";
}

export function isValidEventTimeRange(start: unknown, end: unknown): boolean {
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  return typeof start === "string" && typeof end === "string" &&
    timePattern.test(start) && timePattern.test(end) && start < end;
}

export function getSubjectEventLabel(kind: SubjectEventKind): string {
  return kind === "event" ? "Evento" : kind === "milestone" ? "Hito" : "Vencimiento";
}

export function isValidSubjectEventDraft(draft: SubjectEventDraft): boolean {
  return (
    isSubjectEventKind(draft.kind) &&
    Boolean(draft.description.trim()) &&
    isValidDateOnly(draft.date) &&
    (draft.kind !== "event" || isValidEventTimeRange(draft.startTime, draft.endTime)) &&
    (draft.phaseId === undefined || draft.phaseId === null || typeof draft.phaseId === "string")
  );
}

export function isFutureDate(date: DateOnly | null, today = getTodayDateOnly()) {
  return Boolean(date && compareDateOnly(date, today) > 0);
}

export function isTodayDate(date: DateOnly | null, today = getTodayDateOnly()) {
  return date === today;
}

export function isActiveTask(task: Task): boolean {
  return task.status !== "completed";
}

export function uniqueIds(ids: string[] | undefined): string[] {
  return Array.from(new Set((ids ?? []).filter(Boolean)));
}

export function normalizeTaskDraft(draft: TaskDraft, now = new Date()): Task {
  const timestamp = now.toISOString();

  return {
    id: createId("task"),
    title: draft.title.trim(),
    notes: draft.notes?.trim() ?? "",
    status: draft.status ?? "pending",
    subjectIds: uniqueIds(draft.subjectIds),
    phaseId: draft.phaseId || null,
    deliverableId: draft.deliverableId || null,
    parentTaskId: draft.parentTaskId || null,
    hacerEl: draft.hacerEl || null,
    venceEl: draft.venceEl || null,
    ...(draft.reminder ? { reminder: draft.reminder } : {}),
    priority: draft.priority ?? "normal",
    aiSuggestion: draft.aiSuggestion ?? null,
    createdAt: timestamp,
    updatedAt: timestamp,
    completedAt: draft.status === "completed" ? timestamp : null,
  };
}

export function isValidSubjectDeliverableDraft(draft: SubjectDeliverableDraft): boolean {
  return Boolean(draft.name.trim() && draft.description.trim());
}

export function createSubjectDeliverable(
  subjectId: string,
  draft: SubjectDeliverableDraft,
  now = new Date(),
): SubjectDeliverable {
  const timestamp = now.toISOString();

  return {
    id: createId("deliverable"),
    subjectId,
    name: draft.name.trim(),
    description: draft.description.trim(),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function patchSubjectDeliverable(
  deliverable: SubjectDeliverable,
  patch: Partial<SubjectDeliverableDraft>,
  now = new Date(),
): SubjectDeliverable | null {
  const updated = {
    ...deliverable,
    name: patch.name?.trim() ?? deliverable.name,
    description: patch.description?.trim() ?? deliverable.description,
    updatedAt: now.toISOString(),
  };

  return isValidSubjectDeliverableDraft(updated) ? updated : null;
}

export function sortedSubjectDeliverables(
  deliverables: SubjectDeliverable[],
  subjectId?: string,
): SubjectDeliverable[] {
  return deliverables
    .filter((deliverable) => !subjectId || deliverable.subjectId === subjectId)
    .sort(
      (a, b) =>
        a.createdAt.localeCompare(b.createdAt) ||
        a.name.localeCompare(b.name, "es") ||
        a.id.localeCompare(b.id),
    );
}

export function getTaskAvailableDeliverables(
  deliverables: SubjectDeliverable[],
  subjectIds: string[],
): SubjectDeliverable[] {
  const selectedSubjectIds = new Set(subjectIds);
  return sortedSubjectDeliverables(deliverables).filter((deliverable) =>
    selectedSubjectIds.has(deliverable.subjectId),
  );
}

export function normalizeTaskDeliverableAssignment(
  deliverables: SubjectDeliverable[],
  subjectIds: string[],
  deliverableId: string | null | undefined,
): string | null {
  if (!deliverableId) return null;
  const deliverable = deliverables.find((item) => item.id === deliverableId);
  return deliverable && subjectIds.includes(deliverable.subjectId) ? deliverable.id : null;
}

export function removeSubjectDeliverableFromWorkspace(
  workspace: WorkspaceData,
  deliverableId: string,
  updatedAt = new Date().toISOString(),
): WorkspaceData {
  return {
    ...workspace,
    deliverables: (workspace.deliverables ?? []).filter((item) => item.id !== deliverableId),
    tasks: workspace.tasks.map((task) =>
      task.deliverableId === deliverableId
        ? { ...task, deliverableId: null, updatedAt }
        : task,
    ),
  };
}

export function createSubjectPhase(
  subjectId: string,
  draft: SubjectPhaseDraft,
  order: number,
  now = new Date(),
): SubjectPhase {
  const timestamp = now.toISOString();

  return {
    id: createId("phase"),
    subjectId,
    name: draft.name.trim(),
    plannedStart: draft.plannedStart || null,
    executedStart: draft.executedStart || null,
    plannedEnd: draft.plannedEnd || null,
    executedEnd: draft.executedEnd || null,
    order,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function createSubjectEvent(
  subjectId: string,
  draft: SubjectEventDraft,
  now = new Date(),
): SubjectEvent {
  const timestamp = now.toISOString();

  return {
    id: createId("event"),
    subjectId,
    phaseId: draft.phaseId || null,
    kind: draft.kind,
    description: draft.description.trim(),
    date: draft.date,
    startTime: draft.kind === "event" ? draft.startTime ?? null : null,
    endTime: draft.kind === "event" ? draft.endTime ?? null : null,
    ...(draft.reminder ? { reminder: draft.reminder } : {}),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function patchSubjectEvent(
  event: SubjectEvent,
  patch: Partial<SubjectEventDraft>,
  now = new Date(),
): SubjectEvent | null {
  const updated: SubjectEvent = {
    ...event,
    ...patch,
    phaseId: patch.phaseId === undefined ? event.phaseId : patch.phaseId,
    description: patch.description?.trim() ?? event.description,
    updatedAt: now.toISOString(),
  };

  if (updated.kind !== "event") {
    updated.startTime = null;
    updated.endTime = null;
  }

  return isValidSubjectEventDraft(updated) ? updated : null;
}

export function sortedSubjectEvents(
  events: SubjectEvent[],
  subjectId?: string,
): SubjectEvent[] {
  return events
    .filter((event) => !subjectId || event.subjectId === subjectId)
    .sort(
      (a, b) =>
        compareDateOnly(a.date, b.date) ||
        (a.startTime ?? "").localeCompare(b.startTime ?? "") ||
        a.createdAt.localeCompare(b.createdAt) ||
        a.id.localeCompare(b.id),
    );
}

export function removeSubjectEventFromWorkspace(
  workspace: WorkspaceData,
  eventId: string,
): WorkspaceData {
  return {
    ...workspace,
    subjectEvents: (workspace.subjectEvents ?? []).filter((event) => event.id !== eventId),
  };
}

export type PhaseDateRangeError = "planned" | "executed" | null;

export function getPhaseDateRangeError(
  phase: Pick<
    SubjectPhaseDraft,
    "plannedStart" | "plannedEnd" | "executedStart" | "executedEnd"
  >,
): PhaseDateRangeError {
  if (
    phase.plannedStart &&
    phase.plannedEnd &&
    compareDateOnly(phase.plannedEnd, phase.plannedStart) < 0
  ) {
    return "planned";
  }

  if (
    phase.executedStart &&
    phase.executedEnd &&
    compareDateOnly(phase.executedEnd, phase.executedStart) < 0
  ) {
    return "executed";
  }

  return null;
}

export function sortedSubjectPhases(
  phases: SubjectPhase[],
  subjectId?: string,
): SubjectPhase[] {
  return phases
    .filter((phase) => !subjectId || phase.subjectId === subjectId)
    .sort((a, b) => a.order - b.order || a.createdAt.localeCompare(b.createdAt));
}

export function normalizePhaseOrder(phases: SubjectPhase[]): SubjectPhase[] {
  const subjectIds = Array.from(new Set(phases.map((phase) => phase.subjectId)));

  return subjectIds.flatMap((subjectId) =>
    sortedSubjectPhases(phases, subjectId).map((phase, order) => ({ ...phase, order })),
  );
}

export function reorderSubjectPhases(
  phases: SubjectPhase[],
  subjectId: string,
  orderedPhaseIds: string[],
): SubjectPhase[] {
  const current = sortedSubjectPhases(phases, subjectId);
  const byId = new Map(current.map((phase) => [phase.id, phase]));
  const requested = uniqueIds(orderedPhaseIds)
    .map((id) => byId.get(id))
    .filter((phase): phase is SubjectPhase => Boolean(phase));
  const requestedIds = new Set(requested.map((phase) => phase.id));
  const ordered = [...requested, ...current.filter((phase) => !requestedIds.has(phase.id))];
  const orderById = new Map(ordered.map((phase, order) => [phase.id, order]));

  return phases.map((phase) =>
    phase.subjectId === subjectId
      ? { ...phase, order: orderById.get(phase.id) ?? phase.order }
      : phase,
  );
}

export function getTaskAvailablePhases(
  phases: SubjectPhase[],
  subjectIds: string[],
): SubjectPhase[] {
  const selectedSubjectIds = new Set(subjectIds);
  return sortedSubjectPhases(phases).filter((phase) => selectedSubjectIds.has(phase.subjectId));
}

export function isTaskPhaseCompatible(
  phases: SubjectPhase[],
  subjectIds: string[],
  phaseId: string | null | undefined,
): boolean {
  if (!phaseId) {
    return true;
  }

  const phase = phases.find((item) => item.id === phaseId);
  return Boolean(phase && subjectIds.includes(phase.subjectId));
}

export function normalizeTaskPhaseAssignment(
  phases: SubjectPhase[],
  subjectIds: string[] | undefined,
  phaseId: string | null | undefined,
): { subjectIds: string[]; phaseId: string | null } {
  const nextSubjectIds = uniqueIds(subjectIds);

  if (!phaseId) {
    return { subjectIds: nextSubjectIds, phaseId: null };
  }

  const phase = phases.find((item) => item.id === phaseId);

  if (!phase) {
    return { subjectIds: nextSubjectIds, phaseId: null };
  }

  return {
    subjectIds: uniqueIds([...nextSubjectIds, phase.subjectId]),
    phaseId: phase.id,
  };
}

export function removePhaseFromWorkspace(
  workspace: WorkspaceData,
  phaseId: string,
  updatedAt = new Date().toISOString(),
): WorkspaceData {
  const deleted = workspace.phases.find((phase) => phase.id === phaseId);
  const remaining = workspace.phases.filter((phase) => phase.id !== phaseId);
  const phases = deleted
    ? reorderSubjectPhases(
        remaining,
        deleted.subjectId,
        sortedSubjectPhases(remaining, deleted.subjectId).map((phase) => phase.id),
      )
    : remaining;

  return {
    ...workspace,
    phases,
    tasks: workspace.tasks.map((task) =>
      task.phaseId === phaseId ? { ...task, phaseId: null, updatedAt } : task,
    ),
    subjectEvents: (workspace.subjectEvents ?? []).map((event) =>
      event.phaseId === phaseId ? { ...event, phaseId: null, updatedAt } : event,
    ),
  };
}

export function removeSubjectFromWorkspace(
  workspace: WorkspaceData,
  subjectId: string,
  updatedAt = new Date().toISOString(),
): WorkspaceData {
  const deletedSubjectIds = new Set([
    subjectId,
    ...getSubjectDescendantIds(workspace.subjects, subjectId),
  ]);
  const deletedPhaseIds = new Set(
    workspace.phases
      .filter((phase) => deletedSubjectIds.has(phase.subjectId))
      .map((phase) => phase.id),
  );
  const deletedDeliverableIds = new Set(
    (workspace.deliverables ?? [])
      .filter((deliverable) => deletedSubjectIds.has(deliverable.subjectId))
      .map((deliverable) => deliverable.id),
  );

  return {
    ...workspace,
    subjects: workspace.subjects.filter((subject) => !deletedSubjectIds.has(subject.id)),
    deliverables: (workspace.deliverables ?? []).filter(
      (deliverable) => !deletedDeliverableIds.has(deliverable.id),
    ),
    phases: workspace.phases.filter((phase) => !deletedPhaseIds.has(phase.id)),
    subjectEvents: (workspace.subjectEvents ?? []).filter(
      (event) => !deletedSubjectIds.has(event.subjectId),
    ),
    tasks: workspace.tasks.map((task) => ({
      ...task,
      subjectIds: task.subjectIds.filter((id) => !deletedSubjectIds.has(id)),
      phaseId: task.phaseId && deletedPhaseIds.has(task.phaseId) ? null : task.phaseId,
      deliverableId:
        task.deliverableId && deletedDeliverableIds.has(task.deliverableId)
          ? null
          : task.deliverableId,
      updatedAt,
    })),
  };
}

export function createSubject(
  name: string,
  horizon: SubjectHorizon = "none",
  parentSubjectId: string | null = null,
  now = new Date(),
): Subject {
  const timestamp = now.toISOString();

  return {
    id: createId("subject"),
    name: name.trim(),
    parentSubjectId: parentSubjectId || null,
    horizon,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function getHorizonLabel(horizon: SubjectHorizon) {
  return subjectHorizons.find((item) => item.value === horizon)?.label ?? "Sin plazo";
}

export function getSubjectDescendantIds(subjects: Subject[], subjectId: string): string[] {
  const descendants: string[] = [];
  const queue = [subjectId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    const children = subjects.filter((subject) => subject.parentSubjectId === currentId);

    for (const child of children) {
      descendants.push(child.id);
      queue.push(child.id);
    }
  }

  return descendants;
}

export function getSubjectAndDescendantIds(subjects: Subject[], subjectId: string): string[] {
  return [subjectId, ...getSubjectDescendantIds(subjects, subjectId)];
}

export function getSubjectPath(subjects: Subject[], subjectId: string | null): string {
  if (!subjectId) {
    return "Sin asunto";
  }

  const byId = new Map(subjects.map((subject) => [subject.id, subject]));
  const path: string[] = [];
  let current = byId.get(subjectId);

  while (current) {
    path.unshift(current.name);
    current = current.parentSubjectId ? byId.get(current.parentSubjectId) : undefined;
  }

  return path.length > 0 ? path.join(" / ") : "Asunto";
}

export function getTaskDescendantIds(tasks: Task[], taskId: string): string[] {
  const descendants: string[] = [];
  const queue = [taskId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    const children = tasks.filter((task) => task.parentTaskId === currentId);

    for (const child of children) {
      descendants.push(child.id);
      queue.push(child.id);
    }
  }

  return descendants;
}

export function getAvailableParentTasks(tasks: Task[], taskId: string): Task[] {
  const excludedIds = new Set([taskId, ...getTaskDescendantIds(tasks, taskId)]);

  return sortedTasks(tasks.filter((task) => !excludedIds.has(task.id)));
}

export function sortedTasks(tasks: Task[]): Task[] {
  const priorityWeight: Record<TaskPriority, number> = {
    high: 0,
    normal: 1,
    low: 2,
  };

  return [...tasks].sort((a, b) => {
    const dateA = a.hacerEl ?? a.venceEl ?? "9999-12-31";
    const dateB = b.hacerEl ?? b.venceEl ?? "9999-12-31";
    const dateCompare = compareDateOnly(dateA, dateB);

    if (dateCompare !== 0) {
      return dateCompare;
    }

    const priorityCompare = priorityWeight[a.priority] - priorityWeight[b.priority];

    if (priorityCompare !== 0) {
      return priorityCompare;
    }

    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function taskTreeItems(tasks: Task[]): TaskTreeItem[] {
  const visibleIds = new Set(tasks.map((task) => task.id));
  const childrenByParent = new Map<string, Task[]>();

  for (const task of tasks) {
    if (task.parentTaskId && visibleIds.has(task.parentTaskId)) {
      const siblings = childrenByParent.get(task.parentTaskId) ?? [];
      siblings.push(task);
      childrenByParent.set(task.parentTaskId, siblings);
    }
  }

  const roots = sortedTasks(
    tasks.filter((task) => !task.parentTaskId || !visibleIds.has(task.parentTaskId)),
  );
  const items: TaskTreeItem[] = [];

  function walk(task: Task, depth: number) {
    items.push({ task, depth });

    for (const child of sortedTasks(childrenByParent.get(task.id) ?? [])) {
      walk(child, depth + 1);
    }
  }

  for (const root of roots) {
    walk(root, 0);
  }

  return items;
}

export function isTaskFromPreviousDays(task: Task, today: DateOnly): boolean {
  return [task.hacerEl, task.venceEl].some((date) => date && compareDateOnly(date, today) < 0);
}

export type TodayTaskGroup = "today" | "previous";

export function getTodayTaskGroup(task: Task, today: DateOnly): TodayTaskGroup | null {
  if (!isActiveTask(task)) return null;
  if (isTaskFromPreviousDays(task, today)) return "previous";
  return isTodayDate(task.hacerEl, today) || isTodayDate(task.venceEl, today) ? "today" : null;
}

export function getTodayTasks(tasks: Task[], today = getTodayDateOnly()): Task[] {
  return sortedTasks(tasks.filter((task) => getTodayTaskGroup(task, today) !== null));
}

export function isInboxTask(task: Task): boolean {
  return isActiveTask(task) && !task.inboxReviewed && (
    !!task.aiSuggestion ||
    (task.subjectIds.length === 0 && !task.parentTaskId && !task.hacerEl && !task.venceEl)
  );
}

export function getInboxTasks(tasks: Task[]): Task[] {
  return tasks.filter(isInboxTask).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getReviewedUnassignedTasks(tasks: Task[]): Task[] {
  return sortedTasks(tasks.filter((task) =>
    task.inboxReviewed && isActiveTask(task) && !task.subjectIds.length && !task.parentTaskId,
  ));
}

export function removeTaskFromList(tasks: Task[], taskId: string): Task[] {
  return tasks.filter(({ id }) => id !== taskId).map((task) =>
    task.parentTaskId === taskId ? { ...task, parentTaskId: null } : task,
  );
}

export function getUpcomingTasks(
  tasks: Task[],
  today = getTodayDateOnly(),
): Task[] {
  return sortedTasks(
    tasks.filter(
      (task) =>
        isActiveTask(task) &&
        (isFutureDate(task.hacerEl, today) || isFutureDate(task.venceEl, today)),
    ),
  );
}

export function getWaitingTasks(tasks: Task[]): Task[] {
  return sortedTasks(tasks.filter((task) => task.status === "waiting"));
}

export function getCompletedTasks(tasks: Task[]): Task[] {
  return [...tasks]
    .filter((task) => task.status === "completed")
    .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));
}

export function getSubjectTasks(
  tasks: Task[],
  subjects: Subject[],
  subjectId: string,
  includeCompleted = false,
): Task[] {
  const subjectIds = new Set(getSubjectAndDescendantIds(subjects, subjectId));

  return sortedTasks(
    tasks.filter(
      (task) => (includeCompleted || isActiveTask(task)) && task.subjectIds.some((id) => subjectIds.has(id)),
    ),
  );
}

export function getUnplannedDeadlineTasks(
  tasks: Task[],
  today = getTodayDateOnly(),
): Task[] {
  return sortedTasks(
    tasks.filter(
      (task) =>
        isActiveTask(task) &&
        !task.hacerEl &&
        Boolean(task.venceEl) &&
        compareDateOnly(task.venceEl as DateOnly, today) >= 0,
    ),
  );
}

export function updateTaskStatus(task: Task, status: TaskStatus): Task {
  const timestamp = new Date().toISOString();

  return {
    ...task,
    status,
    updatedAt: timestamp,
    completedAt: status === "completed" ? timestamp : null,
  };
}
