import { copyIdealDayGoals } from "./ideal-day";
import { createIntakeFromPlan, createNutritionPlanItem, generateNutritionShoppingList } from "./nutrition";
import { changeWorkspace, workspaceInput, WorkspaceInputError } from "./mcp-workspace";
import { isInboxTask } from "./tasks";
import { paymentExpenseId } from "./finance";
import { getPocketBaseWorkspace, savePocketBaseWorkspace } from "./pocketbase-server";
import { withWorkspaceWrite } from "./workspace-write";

const destinations = {
  subjectEvents: "subject_event", locationEntries: "location", expectations: "expectation",
  financeEntries: "finance_entry", financeDuePayments: "finance_due_payment",
  nutritionHydrationEntries: "nutrition_hydration", nutritionIntakeEntries: "nutrition_intake",
} as const;

type Action =
  | { action: "convert_capture"; captureId: string; section: keyof typeof destinations; fields: Record<string, unknown> }
  | { action: "payment_expense"; paymentId: string; fields: Record<string, unknown> }
  | { action: "copy_goals"; goalIds: string[]; date: string }
  | { action: "copy_meal"; itemId: string; date: string }
  | { action: "consume_meal"; itemId: string }
  | { action: "generate_shopping"; startDate: string; endDate: string };

// Each action grants a specific write. Return only the new IDs, never the source data.
export function runWorkspaceAction(owner: string, input: Action) {
  if ((process.env.POCKETBASE_NORMALIZED_READS === "false") !== (process.env.POCKETBASE_NORMALIZED_WRITES === "false")) {
    throw new WorkspaceInputError("La lectura y escritura del espacio deben usar el mismo almacenamiento.");
  }
  return withWorkspaceWrite(owner, async () => {
    let data = await getPocketBaseWorkspace(owner);
    let ids: string[];
    switch (input.action) {
      case "convert_capture": {
        const capture = data.tasks.find(({ id }) => id === input.captureId);
        if (!capture || !isInboxTask(capture) || capture.aiSuggestion?.type !== destinations[input.section]) {
          throw new WorkspaceInputError("La captura no tiene una sugerencia para ese destino.");
        }
        const created = changeWorkspace(data, workspaceInput.parse({ section: input.section, action: "create", fields: input.fields }));
        data = changeWorkspace(created.workspace, workspaceInput.parse({ section: "tasks", action: "delete", id: capture.id })).workspace;
        ids = [created.id!];
        break;
      }
      case "payment_expense": {
        const payment = data.financeDuePayments.find(({ id }) => id === input.paymentId);
        const account = data.financeAccounts.find(({ id }) => id === input.fields.accountId);
        if (payment?.status !== "paid" || account?.currency !== payment.currency || input.fields.kind !== "expense") {
          throw new WorkspaceInputError("Elegí un pago realizado y una cuenta de la misma moneda.");
        }
        const id = paymentExpenseId(payment.id);
        data = changeWorkspace(data, workspaceInput.parse({ id, section: "financeEntries", action: "create", fields: input.fields })).workspace;
        ids = [id];
        break;
      }
      case "copy_goals": {
        const copies = copyIdealDayGoals(data.idealDayGoals, input.goalIds, input.date);
        if (!copies.length) throw new WorkspaceInputError("No hay objetivos disponibles para copiar a esa fecha.");
        data.idealDayGoals.push(...copies);
        ids = copies.map(({ id }) => id);
        break;
      }
      case "copy_meal":
      case "consume_meal": {
        const item = data.nutritionPlanItems.find(({ id }) => id === input.itemId);
        if (!item) throw new WorkspaceInputError("No se encontró la comida planificada.");
        if (input.action === "copy_meal") {
          const { mealType, sourceType, sourceId, servingsMilli } = item;
          const copy = createNutritionPlanItem({ date: input.date, mealType, sourceType, sourceId, servingsMilli },
            new Set(data.nutritionFoods.map(({ id }) => id)), new Set(data.nutritionRecipes.map(({ id }) => id)));
          if (!copy) throw new WorkspaceInputError("No se pudo copiar la comida.");
          data.nutritionPlanItems.push(copy);
          ids = [copy.id];
        } else {
          const entry = createIntakeFromPlan(item, data.nutritionFoods, data.nutritionRecipes);
          if (!entry) throw new WorkspaceInputError("No se pudo registrar el consumo.");
          data.nutritionIntakeEntries.push(entry);
          ids = [entry.id];
        }
        break;
      }
      case "generate_shopping": {
        const list = generateNutritionShoppingList(input.startDate, input.endDate, data.nutritionPlanItems, data.nutritionFoods, data.nutritionRecipes);
        if (!list) throw new WorkspaceInputError("Revisá las fechas y las comidas del plan.");
        data.nutritionShoppingLists.push(list);
        ids = [list.id];
        break;
      }
    }
    await savePocketBaseWorkspace(owner, data);
    return { ids };
  });
}
