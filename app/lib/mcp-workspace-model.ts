import { z } from "zod";
import { financeAccountTypes } from "./finance";
import { parseReminderZone } from "./item-reminders";
import { isValidDateOnly, subjectHorizons, taskPriorities, taskStatuses, type WorkspaceData } from "./tasks";

const key = z.string().min(1).max(160);
const title = z.string().trim().min(1);
const text = z.string().trim().default("");
const date = z.string().refine(isValidDateOnly, "Fecha inválida. Usá AAAA-MM-DD.");
const nullableDate = date.nullable().default(null);
const ref = key.nullable().default(null);
const instant = z.iso.datetime({ offset: true }).nullable().default(null);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const zone = z.string().refine((value) => Boolean(parseReminderZone(value)), "Zona horaria inválida.");
const reminder = z.discriminatedUnion("anchor", [
  z.strictObject({ anchor: z.literal("start"), minutesBefore: z.union([z.literal(15), z.literal(60), z.literal(1440)]), timeZone: zone }),
  z.strictObject({ anchor: z.enum(["planned", "due", "date"]), daysOffset: z.int().min(-30).max(30), time, timeZone: zone }),
]).nullable().optional();
const positive = z.int().positive();
const goal = positive.nullable().default(null);
const unit = z.enum(["g", "ml", "unit"]);
const mealType = z.enum(["breakfast", "lunch", "snack", "dinner", "other"]);
const sourceType = z.enum(["food", "recipe"]);
const nutrients = {
  energyKcalMilli: z.int().nonnegative().default(0), proteinGramsMilli: z.int().nonnegative().default(0),
  carbsGramsMilli: z.int().nonnegative().default(0), fatGramsMilli: z.int().nonnegative().default(0),
  fiberGramsMilli: z.int().nonnegative().default(0),
};
const currency = z.string().regex(/^[A-Z]{3}$/);

export const recordSchemas = {
  tasks: z.strictObject({
    title, notes: text, status: z.enum(taskStatuses.map((s) => s.value)).default("pending"), priority: z.enum(taskPriorities.map((p) => p.value)).default("normal"),
    subjectIds: z.array(key).default([]), parentTaskId: ref, phaseId: ref, deliverableId: ref,
    hacerEl: nullableDate, venceEl: nullableDate, reminder, completedAt: instant,
    aiSuggestion: z.record(z.string(), z.json()).nullable().default(null), inboxReviewed: z.boolean().optional(),
  }),
  subjects: z.strictObject({ name: title, horizon: z.enum(subjectHorizons.map((h) => h.value)).default("none"), parentSubjectId: ref }),
  deliverables: z.strictObject({ name: title, description: title, subjectId: key }),
  phases: z.strictObject({ name: title, subjectId: key, order: z.int().nonnegative().default(0),
    plannedStart: nullableDate, executedStart: nullableDate, plannedEnd: nullableDate, executedEnd: nullableDate }),
  subjectEvents: z.strictObject({ subjectId: key, phaseId: ref, kind: z.enum(["milestone", "deadline", "event"]), description: title,
    date, startTime: time.nullable().default(null), endTime: time.nullable().default(null), reminder }),
  expectations: z.strictObject({ title, notes: text, expectedDate: date, quantity: goal, source: text,
    status: z.enum(["pending", "occurred", "not_occurred"]).default("pending"), resolvedAt: instant, reminder }),
  idealDayGoals: z.strictObject({ date, title, notes: text, completed: z.boolean().default(false) }),
  locationEntries: z.strictObject({ date, startTime: time, endTime: time, plannedLocation: title, actualLocation: text, notes: text }),
  financeAccounts: z.strictObject({ name: title, type: z.enum(financeAccountTypes.map((a) => a.value)), currency, openingBalanceMinor: z.int().default(0) }),
  financeEntries: z.strictObject({
    accountId: key, kind: z.enum(["income", "expense"]), date, description: title,
    amountMinor: positive.describe("Importe total en centavos, incluido el recargo."), category: text,
    expense: z.strictObject({
      platform: text, channel: text, method: text, recipient: text,
      feeMinor: z.int().nonnegative().default(0), feeBasisPoints: positive.optional(),
    }).nullable().optional(),
  }),
  financeDuePayments: z.strictObject({ accountId: ref, description: title, amountMinor: positive, currency, dueDate: date, reminder,
    category: text, status: z.enum(["pending", "paid"]).default("pending"), paidAt: instant }),
  nutritionProfile: z.strictObject({ energyGoalKcalMilli: goal, proteinGoalGramsMilli: goal, carbsGoalGramsMilli: goal,
    fatGoalGramsMilli: goal, fiberGoalGramsMilli: goal, waterGoalMl: goal, preferences: z.array(title).default([]),
    allergies: z.array(title).default([]), intolerances: z.array(title).default([]) }),
  nutritionFoods: z.strictObject({ name: title, referenceQuantityMilli: positive, unit, ...nutrients }),
  nutritionRecipes: z.strictObject({ name: title, servingsMilli: positive, ingredients: z.array(z.strictObject({ id: key, foodId: key, quantityMilli: positive })).min(1) }),
  nutritionPlanItems: z.strictObject({ date, mealType, sourceType, sourceId: key, servingsMilli: positive }),
  nutritionIntakeEntries: z.strictObject({ date, mealType, description: title, quantityMilli: positive, unitLabel: title,
    sourceType: sourceType.nullable().default(null), sourceId: ref, planItemId: ref, ...nutrients }),
  nutritionHydrationEntries: z.strictObject({ date, amountMl: positive }),
  nutritionShoppingLists: z.strictObject({ name: title, startDate: date, endDate: date, items: z.array(z.strictObject({
    id: key, foodId: ref, label: title, quantityMilli: positive, unit, checked: z.boolean().default(false), manual: z.boolean().default(true),
  })).default([]) }),
} satisfies Record<keyof WorkspaceData, z.ZodObject>;

export const sections = Object.keys(recordSchemas) as (keyof WorkspaceData)[];
