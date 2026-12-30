import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import {
  createMcpHandler, isLegacyRequest, McpServer, ProtocolError, ProtocolErrorCode,
  ResourceNotFoundError, WebStandardStreamableHTTPServerTransport,
} from "@modelcontextprotocol/server";
import { z } from "zod";
import { authenticateAgent } from "./access-store";
import { agentTools, canEditField, operations, reminderIds, shoppingActions, type AgentGrant, type AgentTool } from "./access";
import { getFinanceCurrencySummaries } from "./finance";
import { getNutritionDailySummary } from "./nutrition";
import { runWorkspaceAction } from "./mcp-workspace-actions";
import { recordSchemas, sections } from "./mcp-workspace-model";
import { deleteCompanionConversation, listCompanionConversations, listCompanionMessages, renameCompanionConversation } from "./companion-persistence";
import { MAX_COMPANION_MESSAGE_LENGTH, MAX_COMPANION_TITLE_LENGTH, normalizeCompanionTitle } from "./companion";
import { sendCompanionMessage } from "./companion-message-service";
import { MAX_CAPTURE_AUDIO_BYTES, MAX_CAPTURE_TEXT_LENGTH, processCaptureText, transcribeCaptureAudio } from "./ai-capture";
import { operateWorkspace, SavedWithWarning, TaskStatusUpdate, workspaceInput, WorkspaceInputError } from "./mcp-workspace";
import { withWorkspaceWrite } from "./workspace-write";
import { getPushDevice, removePushDevice, savePushDevice } from "./push-reminder-store";
import { getSubscriptionVapidDetails, parseBrowserSubscription, parseReminderZone } from "./task-push";
import { answerLimit, parseReviewAnswers } from "./daily-review";
import { deleteReview, listReviewDates, readReview, saveReview } from "./daily-review-store";
import { getPocketBaseWorkspace, pocketBaseRequest } from "./pocketbase-server";
import { isValidDateOnly, normalizeTaskDraft } from "./tasks";
import { selectTasks } from "./task-view";
import { changeView, loadView, todayForTasks, viewInput } from "./mcp-task-view";
import { logMcpError } from "./mcp-log";

const date = z.string().refine(isValidDateOnly, "Usá una fecha válida AAAA-MM-DD.");
const deviceKey = z.string().regex(/^[a-f0-9]{64}$/);
const reminderInputs = {
  status: z.strictObject({ action: z.literal("status"), deviceKey: deviceKey.optional() }),
  register: z.strictObject({ action: z.literal("register"), timeZone: z.string(), subscription: z.strictObject({
    endpoint: z.string(), keys: z.strictObject({ auth: z.string(), p256dh: z.string() }),
  }) }),
  unregister: z.strictObject({ action: z.literal("unregister"), deviceKey }),
};

function workspaceAccess(grants: AgentGrant[]) {
  const entries = sections.map((section) => {
    const editable = Object.keys(recordSchemas[section].shape).some((name) => canEditField(grants, section, name));
    const allowed = operations.filter((op) => op === "edit" ? editable : grants.includes(`${section}_${op}`));
    const actions = allowed.flatMap((op) => op === "read" ? ["list", "get"] : [op === "edit" ? "update" : op]);
    return { section, actions };
  }).filter(({ actions }) => actions.length);
  const permitted = new Map(entries.map(({ section, actions }) => [section, ["describe", ...actions]]));
  const schema = workspaceInput.extend({
    section: z.enum([...permitted.keys()]),
    action: z.enum(workspaceInput.shape.action.options.filter((action) => [...permitted.values()].some((list) => list.includes(action)))),
  });
  const summary = entries.map(({ section, actions }) => `${section} (${actions.join(", ")})`).join(", ");
  return { permitted, schema, summary };
}

async function runTool(id: AgentTool, action: () => Promise<unknown>) {
  try {
    const result = await action();
    const value = result instanceof SavedWithWarning ? result.value : result;
    const content = [{ type: "text" as const, text: JSON.stringify(value instanceof TaskStatusUpdate ? value.value : value) }];
    // A warning still requires reconciliation. Never issue a receipt for an uncertain write.
    if (result instanceof TaskStatusUpdate) return { content, _meta: { "epixodo/taskUpdate": result.receipt } };
    if (result instanceof SavedWithWarning) {
      const warning = result.verified
        ? "El cambio quedó guardado y se confirmó al volver a leerlo. Hubo un problema al sincronizar el espacio."
        : "PocketBase confirmó la escritura, pero falló la lectura posterior. Se devuelven los datos enviados sin verificar. Consultá el registro antes de reintentar.";
      content.push({ type: "text", text: JSON.stringify({ saved: true, verified: result.verified, warning }) });
    }
    return { content };
  } catch (error) {
    if (!(error instanceof WorkspaceInputError)) logMcpError(id, error);
    return { isError: true, content: [{ type: "text" as const, text: error instanceof WorkspaceInputError ? error.message : "No se pudo completar la operación en Epixodo." }] };
  }
}

// Allow the largest base64 audio capture plus space for the JSON-RPC envelope.
const maxRequestBodySize = 4 * Math.ceil(MAX_CAPTURE_AUDIO_BYTES / 3) + 64 * 1024;

export async function handleMcp(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const agent = await authenticateAgent(request.headers.get("authorization"));
  if (!agent) return new Response(null, { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="Epixodo"' } });

  // The SDK's default legacy fallback streams SSE. Keep JSON for existing clients.
  if (await isLegacyRequest(request, undefined, { maxRequestBodySize })) {
    const server = createAgentServer(agent);
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined, enableJsonResponse: true, maxRequestBodySize,
    });
    try {
      await server.connect(transport);
      return await transport.handleRequest(request);
    } finally {
      await server.close();
    }
  }

  const handler = createMcpHandler(() => createAgentServer(agent), {
    legacy: "reject", maxRequestBodySize, maxSubscriptions: 0,
  });
  try {
    return await handler.fetch(request);
  } finally {
    await handler.close();
  }
}

function createAgentServer(agent: NonNullable<Awaited<ReturnType<typeof authenticateAgent>>>) {
  // Clients cache capabilities at discovery, but grants can change between requests.
  const server = new McpServer({ name: "epixodo", version: "1.0.0" }, {
    capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
  });
  if (!agent.tools.includes("list_tasks")) {
    server.server.setRequestHandler("resources/list", () => ({ resources: [] }));
    server.server.setRequestHandler("resources/templates/list", () => ({ resourceTemplates: [] }));
    server.server.setRequestHandler("resources/read", ({ params }) => { throw new ResourceNotFoundError(params.uri); });
  }
  const { owner } = agent;
  const workspace = () => getPocketBaseWorkspace(owner);
  if (agent.tools.length === 0) {
    server.server.setRequestHandler("tools/list", () => ({ tools: [] }));
    server.server.setRequestHandler("tools/call", () => { throw new ProtocolError(ProtocolErrorCode.InvalidParams, "Unknown tool"); });
  }

  // The server and its tool registry are rebuilt from current grants for every request.
  for (const id of agent.tools) {
    const toolResult = (action: () => Promise<unknown>) => runTool(id, action);
    const description = agentTools[id].label;
    switch (id) {
      case "convert_capture":
        server.registerTool(id, { description: description + ". Requiere permiso para crear en el destino. Para revisar una tarea usá update en tasks.",
          inputSchema: z.object({ captureId: z.string().min(1).max(160), section: z.enum(["subjectEvents", "locationEntries", "expectations", "financeEntries", "financeDuePayments", "nutritionHydrationEntries", "nutritionIntakeEntries"]),
            fields: z.record(z.string(), z.json()) }) },
          (input) => toolResult(async () => {
            if (!agent.grants.includes(`${input.section}_create`)) throw new WorkspaceInputError("No se autorizó crear registros en el destino.");
            return runWorkspaceAction(owner, { action: id, ...input });
          }));
        break;
      case "payment_expense":
        server.registerTool(id, { description: description + ". Usá los campos de financeEntries para registrar el gasto.",
          inputSchema: z.object({ paymentId: z.string().min(1).max(130), fields: recordSchemas.financeEntries.extend({ kind: z.literal("expense") }) }) },
          (input) => toolResult(() => runWorkspaceAction(owner, { action: id, ...input })));
        break;
      case "finance_summary":
        server.registerTool(id, { description, inputSchema: z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/) }) },
          ({ month }) => toolResult(async () => {
            const data = await workspace();
            return getFinanceCurrencySummaries(data.financeAccounts, data.financeEntries, month);
          }));
        break;
      case "nutrition_summary":
        server.registerTool(id, { description, inputSchema: z.object({ date }) }, ({ date }) => toolResult(async () => {
          const data = await workspace();
          return getNutritionDailySummary(date, data.nutritionPlanItems, data.nutritionIntakeEntries, data.nutritionHydrationEntries, data.nutritionFoods, data.nutritionRecipes);
        }));
        break;
      case "copy_goals":
        server.registerTool(id, { description, inputSchema: z.object({ date, goalIds: z.array(z.string().min(1).max(160)).min(1).max(200) }) },
          (input) => toolResult(() => runWorkspaceAction(owner, { action: id, ...input })));
        break;
      case "copy_meal":
        server.registerTool(id, { description, inputSchema: z.object({ date, itemId: z.string().min(1).max(160) }) },
          (input) => toolResult(() => runWorkspaceAction(owner, { action: id, ...input })));
        break;
      case "consume_meal":
        server.registerTool(id, { description, inputSchema: z.object({ itemId: z.string().min(1).max(160) }) },
          (input) => toolResult(() => runWorkspaceAction(owner, { action: id, ...input })));
        break;
      case "generate_shopping":
        server.registerTool(id, { description, inputSchema: z.object({ startDate: date, endDate: date }) },
          (input) => toolResult(() => runWorkspaceAction(owner, { action: id, ...input })));
        break;
      case "manage_workspace": {
        const { permitted, schema, summary } = workspaceAccess(agent.grants);
        server.registerTool(id, { description: "Usá describe para ver los campos y editableFields antes de editar. Acciones permitidas por sección: " + summary, inputSchema: schema },
          (input) => toolResult(async () => {
            const actions = permitted.get(input.section);
            if (!actions?.includes(input.action)) throw new WorkspaceInputError("Acción no autorizada para esta sección.");
            const canEdit = (field: string) => canEditField(agent.grants, input.section, field);
            if (input.action === "update" && !Object.keys(input.fields ?? {}).every(canEdit)) {
              throw new WorkspaceInputError("No tenés permiso para editar alguno de esos campos. Consultá editableFields con describe.");
            }
            const result = await operateWorkspace(owner, input, agent.grants);
            if (input.action === "describe") return { ...result, editableFields: Object.keys(recordSchemas[input.section].shape).filter(canEdit),
              ...(input.section === "nutritionShoppingLists" ? { itemActions: shoppingActions.filter((id) => agent.grants.includes(id)) } : {}) };
            return result;
          }));
        break;
      }
      case "process_capture": {
        const textInput = z.strictObject({ text: z.string().trim().min(1).max(MAX_CAPTURE_TEXT_LENGTH) });
        const audioInput = z.strictObject({ base64: z.base64().min(4).max(Math.ceil(MAX_CAPTURE_AUDIO_BYTES / 3) * 4), mimeType: z.enum(["audio/webm", "audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg"]) });
        const input = !agent.grants.includes("capture_text") ? audioInput : !agent.grants.includes("capture_audio") ? textInput : z.union([textInput, audioInput]);
        server.registerTool(id, { description: "Procesar una captura con IA. Devuelve el título, notas y sugerencia.",
          inputSchema: z.object({ input }) }, ({ input }) => toolResult(async () => {
            if ("text" in input) return processCaptureText(input.text);
            const bytes = Buffer.from(input.base64, "base64");
            if (bytes.byteLength > MAX_CAPTURE_AUDIO_BYTES) throw new WorkspaceInputError("El audio supera el límite de 15 MB.");
            const text = await transcribeCaptureAudio(new File([bytes], "captura." + input.mimeType.split("/")[1], { type: input.mimeType }));
            return processCaptureText(text);
          }));
        break;
      }
      case "list_reviews":
        server.registerTool(id, { description }, () => toolResult(() => listReviewDates(owner)));
        break;
      case "reminder_subscription": {
        const permitted = reminderIds.filter((op) => agent.grants.includes(`reminder_${op}`));
        const [first, ...rest] = permitted.map((op) => reminderInputs[op]);
        server.registerTool(id, { description: description + ". Acciones permitidas: " + permitted.join(", "),
          inputSchema: z.object({ input: z.discriminatedUnion("action", [first, ...rest]) }) }, ({ input }) => toolResult(async () => {
            if (input.action === "unregister") {
              await removePushDevice(input.deviceKey, owner);
              return { enabled: false };
            }
            const vapid = await getSubscriptionVapidDetails();
            if (input.action === "status") {
              const device = await getPushDevice(input.deviceKey);
              return { publicKey: vapid?.publicKey ?? null, enabled: Boolean(vapid && device?.owner === owner) };
            }
            const zone = parseReminderZone(input.timeZone);
            const subscription = parseBrowserSubscription(input.subscription);
            if (!vapid || !zone || !subscription) throw new WorkspaceInputError("Revisá la suscripción, la zona horaria y la disponibilidad del servicio.");
            const deviceKey = await savePushDevice(owner, subscription, zone, undefined, false);
            if (!deviceKey) throw new WorkspaceInputError("No se pudo vincular el dispositivo a tu cuenta.");
            return { enabled: true, deviceKey };
          }));
        break;
      }
      case "delete_review":
        server.registerTool(id, { description, inputSchema: z.object({ date }) }, ({ date }) => toolResult(async () => ({ deleted: await deleteReview(owner, date) })));
        break;
      case "send_message":
        server.registerTool(id, { description, inputSchema: z.object({ content: z.string().trim().min(1).max(MAX_COMPANION_MESSAGE_LENGTH), conversationId: z.string().min(1).max(160).optional() }) },
          (input) => toolResult(async () => {
            if (!agent.grants.includes(input.conversationId ? "conversation_reply" : "conversation_start")) throw new WorkspaceInputError("No tenés permiso para enviar este mensaje.");
            const response = await sendCompanionMessage(owner, input);
            if (!response.ok) throw new Error("No se pudo completar el mensaje.");
            return response.json();
          }));
        break;
      case "rename_conversation":
        server.registerTool(id, { description, inputSchema: z.object({ conversationId: z.string().min(1).max(160), title: z.string().trim().min(1).max(MAX_COMPANION_TITLE_LENGTH) }) },
          ({ conversationId, title }) => toolResult(() => renameCompanionConversation(owner, conversationId, normalizeCompanionTitle(title))));
        break;
      case "delete_conversation":
        server.registerTool(id, { description, inputSchema: z.object({ conversationId: z.string().min(1).max(160) }) },
          ({ conversationId }) => toolResult(async () => ({ deleted: await deleteCompanionConversation(owner, conversationId) })));
        break;
      case "task_view_preferences":
        server.registerTool(id, {
          description: "Preferencias de tareas de esta cuenta. get consulta. Solo si el usuario pide recordar o usar siempre, usá save con las opciones a guardar. Conserva las demás. reset restaura los valores iniciales. Después llamá list_tasks sin parámetros para mostrar la vista.",
          inputSchema: viewInput.extend({ action: z.enum(["get", "save", "reset"]) }),
          annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
        }, ({ action, ...input }) => toolResult(() => changeView(owner, action, input, agent.grants.includes("subjects_read"))));
        break;
      case "list_tasks": {
        const resourceUri = "ui://epixodo/tasks-v3.html";
        const ui = { csp: { connectDomains: [], resourceDomains: [] }, prefersBorder: true };
        // Hosts may cache both the HTML by URI and the previous tool definition.
        for (const uri of [resourceUri, "ui://epixodo/tasks-v2.html", "ui://epixodo/tasks-v1.html"]) {
          const label = uri === resourceUri ? "Tareas de Epixodo" : "Tareas de Epixodo (compatibilidad)";
          registerAppResource(server, label, uri, { _meta: { ui } }, async () => ({
            contents: [{
              uri, mimeType: RESOURCE_MIME_TYPE, _meta: { ui },
              text: await readFile(join(process.cwd(), "build/mcp-tasks.html"), "utf8"),
            }],
          }));
        }
        registerAppTool(server, id, {
          title: "Tareas de Epixodo",
          description: "Mostrá las tareas en la vista interactiva solicitada. Sin argumentos aplica las preferencias guardadas. Los parámetros las reemplazan solo en esta consulta. Para ver todas usá status, priority y period en all. Para recordar cambios usá task_view_preferences si está disponible.",
          inputSchema: viewInput, annotations: { readOnlyHint: true },
          _meta: { ui: { resourceUri } },
        }, async input => {
          const versions: Record<string, string> = Object.create(null);
          const canToggle = canEditField(agent.grants, "tasks", "status");
          const subjects = agent.grants.includes("subjects_read");
          const meta: Record<string, unknown> = {};
          const result = await toolResult(async () => {
            const [data, settings] = await Promise.all([workspace(), loadView(owner, input, subjects)]);
            const today = todayForTasks();
            meta["epixodo/taskView"] = { settings, today, subjects, canSave: agent.tools.includes("task_view_preferences") };
            return selectTasks(data, settings, today).map(({ row, updatedAt }) => {
              if (canToggle) versions[row.id] = updatedAt;
              return row;
            });
          });
          if (canToggle) meta["epixodo/taskVersions"] = versions;
          return result.isError ? result : { ...result, _meta: meta };
        });
        break;
      }
      case "create_task":
        server.registerTool(id, { description, inputSchema: z.object({ title: z.string().trim().min(1).max(200), hacerEl: date.optional(), venceEl: date.optional() }) },
          (input) => toolResult(async () => {
            if (process.env.POCKETBASE_NORMALIZED_WRITES === "false" || process.env.POCKETBASE_NORMALIZED_READS === "false") throw new Error("Se requiere almacenamiento normalizado.");
            const task = normalizeTaskDraft(input);
            await withWorkspaceWrite(owner, () => pocketBaseRequest("/api/collections/tasks/records", { method: "POST", body: {
              owner, client_id: task.id, title: task.title, status: task.status, priority: task.priority,
              do_on: task.hacerEl ?? "", due_on: task.venceEl ?? "", client_created_at: task.createdAt, client_updated_at: task.updatedAt,
            } }));
            return { id: task.id, title: task.title };
          }));
        break;
      case "read_finances":
        server.registerTool(id, { description }, () => toolResult(async () => {
          const { financeAccounts, financeEntries, financeDuePayments } = await workspace();
          return { financeAccounts, financeEntries, financeDuePayments };
        }));
        break;
      case "read_agenda":
        server.registerTool(id, { description }, () => toolResult(async () => {
          const { idealDayGoals, locationEntries } = await workspace();
          return { idealDayGoals, locationEntries };
        }));
        break;
      case "read_nutrition":
        server.registerTool(id, { description }, () => toolResult(async () => {
          const data = await workspace();
          return Object.fromEntries(Object.entries(data).filter(([name]) => name.startsWith("nutrition")));
        }));
        break;
      case "list_expectations":
        server.registerTool(id, { description }, () => toolResult(async () => (await workspace()).expectations));
        break;
      case "read_review":
        server.registerTool(id, { description, inputSchema: z.object({ date }) }, (input) => toolResult(async () => {
          const review = await readReview(owner, input.date);
          return review && { strength: review.strength, mistake: review.mistake, next_step: review.next_step };
        }));
        break;
      case "save_review":
        server.registerTool(id, { description, inputSchema: z.object({ date, strength: z.string().max(answerLimit), mistake: z.string().max(answerLimit), next_step: z.string().max(answerLimit) }) },
          (input) => toolResult(async () => {
            const answers = parseReviewAnswers(input);
            if (!answers) throw new Error("Se requiere una respuesta.");
            await saveReview(owner, input.date, answers, pocketBaseRequest, (existing) => {
              if (!agent.grants.includes(existing ? "edit_review" : "create_review")) throw new WorkspaceInputError("No tenés permiso para guardar este cierre.");
            });
            return { date: input.date };
          }));
        break;
      case "list_conversations":
        server.registerTool(id, { description: description + ". Indicá conversationId para leer los mensajes.", inputSchema: z.object({ conversationId: z.string().min(1).max(160).optional() }) },
          ({ conversationId }) => toolResult(async () => {
            if (!agent.grants.includes(conversationId ? "conversation_read" : "conversation_list")) throw new WorkspaceInputError("Consulta no autorizada.");
            return conversationId ? listCompanionMessages(owner, conversationId) : listCompanionConversations(owner);
          }));
        break;
    }
  }

  return server;
}
