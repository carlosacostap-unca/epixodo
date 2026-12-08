import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { ListToolsRequestSchema, CallToolRequestSchema, ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { authenticateAgent } from "./access-store";
import { agentTools } from "./access";
import { listCompanionConversations, listCompanionMessages } from "./companion-persistence";
import { answerLimit, parseReviewAnswers } from "./daily-review";
import { readReview, saveReview } from "./daily-review-store";
import { getPocketBaseWorkspace, pocketBaseRequest } from "./pocketbase-server";
import { isValidDateOnly, normalizeTaskDraft } from "./tasks";

const date = z.string().refine(isValidDateOnly, "Usá una fecha válida AAAA-MM-DD.");

async function toolResult(action: () => Promise<unknown>) {
  try {
    return { content: [{ type: "text" as const, text: JSON.stringify(await action()) }] };
  } catch {
    return { isError: true, content: [{ type: "text" as const, text: "No se pudo completar la operación en Epixodo." }] };
  }
}

export async function handleMcp(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return new Response(null, { status: 403 });
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
  const agent = await authenticateAgent(request.headers.get("authorization"));
  if (!agent) return new Response(null, { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="Epixodo"' } });
  const server = new McpServer({ name: "epixodo", version: "1.0.0" }, { capabilities: { tools: {} } });
  const { owner } = agent;
  const workspace = () => getPocketBaseWorkspace(owner);
  if (agent.tools.length === 0) {
    server.server.setRequestHandler(ListToolsRequestSchema, () => ({ tools: [] }));
    server.server.setRequestHandler(CallToolRequestSchema, () => { throw new McpError(ErrorCode.InvalidParams, "Unknown tool"); });
  }

  // The server and its tool registry are rebuilt from current grants for every request.
  for (const id of agent.tools) {
    const description = agentTools[id].label;
    switch (id) {
      case "list_tasks":
        server.registerTool(id, { description }, () => toolResult(async () =>
          (await workspace()).tasks.map(({ id, title, notes, status, hacerEl, venceEl, priority }) =>
            ({ id, title, notes, status, hacerEl, venceEl, priority }))));
        break;
      case "create_task":
        server.registerTool(id, { description, inputSchema: { title: z.string().trim().min(1).max(200), hacerEl: date.optional(), venceEl: date.optional() } },
          (input) => toolResult(async () => {
            if (process.env.POCKETBASE_NORMALIZED_WRITES === "false" || process.env.POCKETBASE_NORMALIZED_READS === "false") throw new Error("Se requiere almacenamiento normalizado.");
            const task = normalizeTaskDraft(input);
            await pocketBaseRequest("/api/collections/tasks/records", { method: "POST", body: {
              owner, client_id: task.id, title: task.title, status: task.status, priority: task.priority,
              do_on: task.hacerEl ?? "", due_on: task.venceEl ?? "", client_created_at: task.createdAt, client_updated_at: task.updatedAt,
            } });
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
        server.registerTool(id, { description, inputSchema: { date } }, (input) => toolResult(async () => {
          const review = await readReview(owner, input.date);
          return review && { strength: review.strength, mistake: review.mistake, next_step: review.next_step };
        }));
        break;
      case "save_review":
        server.registerTool(id, { description, inputSchema: { date, strength: z.string().max(answerLimit), mistake: z.string().max(answerLimit), next_step: z.string().max(answerLimit) } },
          (input) => toolResult(async () => {
            const answers = parseReviewAnswers(input);
            if (!answers) throw new Error("Se requiere una respuesta.");
            await saveReview(owner, input.date, answers);
            return { date: input.date };
          }));
        break;
      case "list_conversations":
        server.registerTool(id, { description: description + ". Indicá conversationId para leer los mensajes.", inputSchema: { conversationId: z.string().min(1).max(160).optional() } },
          ({ conversationId }) => toolResult(() => conversationId ? listCompanionMessages(owner, conversationId) : listCompanionConversations(owner)));
        break;
    }
  }

  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}
