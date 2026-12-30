import assert from "node:assert/strict";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { Client as LegacyClient } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport as LegacyTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { POST as handleMcp } from "../app/api/mcp/route.ts";
import { ownerKey, revokeKey, rotateKey } from "../app/lib/access-store.ts";
import { areaIds, delegateAll, operationGrants, policyFromRecord, toolIds, validPolicy, selectedGrants, grantIds, registeredTools, isReadOnly, resources, fieldActions, fieldIds, editGrant } from "../app/lib/access.ts";
import { recordSchemas } from "../app/lib/mcp-workspace-model.ts";
import { emptyWorkspace } from "../app/lib/tasks.ts";

process.env.POCKETBASE_URL = "https://pb.test";
process.env.POCKETBASE_ADMIN_TOKEN = "test-only";
process.env.OPENAI_API_KEY = "fake-test-only";
const owner = "testowner0000001";
const user = { id: owner, block_workspace: false, block_journal: false, block_companion: true, agent_tools: ["create_task", "read_review", "list_conversations"] };
let key;
const tasks = [];
const collections = new Map([["tasks", tasks]]);
let interceptRequest;
assert.equal(validPolicy({ areas: ["journal"], tools: ["create_task"] }), false);
assert.equal(validPolicy({ areas: ["workspace"], tools: ["admin"] }), false);
assert.equal(validPolicy({ areas: ["workspace"], tools: ["create_task"] }), true);
assert.deepEqual(policyFromRecord({}).tools, []);

globalThis.fetch = async (url, options) => {
  if (url === "https://api.openai.com/v1/responses") {
    const input = JSON.parse(options.body);
    return Response.json({ output_text: Array.isArray(input.input) ? "Respuesta local" : JSON.stringify({
      title: "Planificar el lunes", notes: "Revisar agenda", suggestion: null,
    }) });
  }
  assert.equal(url.origin, "https://pb.test");
  assert.equal(options.headers.Authorization, "Bearer test-only");
  const [, , , collection, , id] = url.pathname.split("/");
  const data = options.body && JSON.parse(options.body);
  interceptRequest?.(collection, options.method, data);
  if (collection === "users" && id === owner) return Response.json(user);
  if (collection === "agent_credentials") {
    if (options.method === "GET") {
      const filter = url.searchParams.get("filter");
      const matches = key && (filter === 'owner = "' + owner + '"' || filter === 'digest = "' + key.digest + '"');
      return Response.json({items: matches ? [{id: key.id, owner}] : []});
    }
    if (options.method === "DELETE") key = undefined;
    else key = { ...key, id: "credential", ...data };
    return Response.json({});
  }
  const rows = collections.get(collection) ?? [];
  collections.set(collection, rows);
  if (options.method === "GET" && !id) {
    const filter = url.searchParams.get("filter");
    assert.ok(filter.includes('owner = "' + owner + '"'));
    const conditions = [...filter.matchAll(/(\w+) = "([^"]+)"/g)];
    return Response.json({ items: rows.filter((row) => conditions.every(([, field, value]) => row[field] === value)), totalPages: 1 });
  }
  if (options.method === "POST") {
    assert.equal(data.owner, owner);
    const row = { ...data, id: crypto.randomUUID() };
    rows.push(row);
    return Response.json(row);
  }
  const row = rows.find((r) => r.id === id);
  assert.equal(row?.owner, owner);
  if (options.method === "PATCH") return Response.json(Object.assign(row, data));
  if (options.method === "DELETE") {
    rows.splice(rows.indexOf(row), 1);
    return new Response(null, { status: 204 });
  }
  throw new Error("Unexpected collection " + collection);
};

const endpoint = new URL("https://epixodo.test/api/mcp");
const post = (headers) => new Request(endpoint, { method: "POST", headers });
assert.equal((await handleMcp(post({}))).status, 401);
assert.equal((await handleMcp(post({cookie: "epixodo_session=test"}))).status, 401);
assert.equal((await handleMcp(post({origin: "https://another.test"}))).status, 403);
const first = await rotateKey(owner);
assert.notEqual(key.digest, first);
assert.equal((await ownerKey(owner)).owner, owner);
const legacy = process.argv.includes("--legacy");
const Transport = legacy ? LegacyTransport : StreamableHTTPClientTransport;
const clientInfo = { name: "access-test", version: "1.0.0" };
if (legacy) {
  // The v1 client always offers its newest revision. Exercise older handshakes explicitly.
  for (const protocolVersion of ["2024-10-07", "2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"]) {
    const rpc = async (method, params) => {
      const response = await handleMcp(new Request(endpoint, {
        method: "POST",
        headers: {
          authorization: "Bearer " + first,
          accept: "application/json, text/event-stream",
          "content-type": "application/json",
          ...(method === "initialize" ? {} : { "mcp-protocol-version": protocolVersion }),
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      }));
      assert.equal(response.status, 200, protocolVersion);
      assert.match(response.headers.get("content-type"), /^application\/json/);
      assert.equal(response.headers.has("mcp-session-id"), false);
      const message = await response.json();
      assert.equal(message.error, undefined);
      return message.result;
    };
    const init = await rpc("initialize", { protocolVersion, clientInfo, capabilities: {} });
    assert.equal(init.protocolVersion, protocolVersion);
    const { tools } = await rpc("tools/list", {});
    assert.deepEqual(tools.map(tool => tool.name).sort(), ["create_task", "read_review"]);
    const result = await rpc("tools/call", { name: "read_review", arguments: { date: "2026-12-08" } });
    assert.equal(result.isError, undefined);
    assert.equal(result.content[0].type, "text");
  }
}
const transportOptions = {
  requestInit: { headers: { Authorization: "Bearer " + first } },
  fetch: (url, init) => handleMcp(new Request(url, init)),
};
if (!legacy) {
  const auto = new Client(clientInfo, { versionNegotiation: { mode: "auto" } });
  await auto.connect(new StreamableHTTPClientTransport(endpoint, transportOptions));
  assert.equal(auto.getNegotiatedProtocolVersion(), "2026-07-28");
  assert.equal(auto.getProtocolEra(), "modern");
  await auto.close();
}
const transport = new Transport(endpoint, transportOptions);
const client = legacy ? new LegacyClient(clientInfo) : new Client(clientInfo, {
  versionNegotiation: { mode: { pin: "2026-07-28" } },
});
await client.connect(transport);
assert.equal(transport.protocolVersion, legacy ? "2025-11-25" : "2026-07-28");
const names = async () => (await client.listTools()).tools.map((tool) => tool.name).sort();
assert.deepEqual(await names(), ["create_task", "read_review"]);
await client.callTool({ name: "create_task", arguments: { title: "Tarea MCP", owner: "other-user" } });
assert.equal(tasks.length, 1);
assert.equal(tasks[0].title, "Tarea MCP");
assert.equal(tasks[0].owner, owner);
const review = await client.callTool({ name: "read_review", arguments: { date: "2026-12-08", owner: "other-user" } });
assert.equal(review.isError, undefined);
assert.deepEqual(delegateAll(["journal"]).tools.sort(), ["create_review", "delete_review", "edit_review", "list_reviews", "read_review"]);
assert.deepEqual(Object.keys(resources).sort(), Object.keys(emptyWorkspace()).sort());
for (const id of fieldIds) {
  const [section, , fields] = fieldActions[id];
  for (const field of fields) {
    assert.ok(field in recordSchemas[section].shape);
    assert.equal(editGrant(section, field), id);
  }
}
const all = delegateAll(areaIds);
assert.equal(validPolicy(all), true);
for (const grant of grantIds) {
  assert.deepEqual(selectedGrants(all, [grant]), [grant], grant);
  assert.ok(registeredTools([grant]).length, grant);
}
user.block_companion = false;
user.agent_tools = delegateAll(areaIds).tools;
assert.deepEqual(await names(), [...toolIds].sort());

// Only the task list is an MCP App. The HTML must be safe for hosts to cache across users.
const toolsWithViews = (await client.listTools()).tools.filter(tool => tool._meta?.ui?.resourceUri);
assert.deepEqual(toolsWithViews.map(tool => tool.name), ["list_tasks"]);
const uri = toolsWithViews[0]._meta.ui.resourceUri;
assert.equal(uri, "ui://epixodo/tasks-v3.html");
assert.equal(toolsWithViews[0]._meta["ui/resourceUri"], uri);
const { resources: views } = await client.listResources();
const previousUri = "ui://epixodo/tasks-v1.html";
assert.deepEqual(views.map(view => view.uri), [uri, "ui://epixodo/tasks-v2.html", previousUri]);
const [view] = (await client.readResource({ uri })).contents;
assert.equal(view.mimeType, "text/html;profile=mcp-app");
assert.equal((await client.readResource({ uri: previousUri })).contents[0].text, view.text);
assert.deepEqual(view._meta.ui.csp, { connectDomains: [], resourceDomains: [] });
assert.ok(view.text.includes("ui/initialize") && view.text.includes("manage_workspace"));
assert.ok(!view.text.includes(first) && !view.text.includes("Tarea MCP") && !view.text.includes(owner));
const listForApp = () => client.callTool({ name: "list_tasks", arguments: {} });
const initialList = await listForApp();
const [listedTask] = JSON.parse(initialList.content[0].text);
assert.equal(listedTask.id, tasks[0].client_id);
assert.deepEqual(Object.keys(listedTask).sort(), ["hacerEl", "id", "notes", "priority", "status", "title", "venceEl"]);
const version = initialList._meta["epixodo/taskVersions"][listedTask.id];
assert.ok(version);
const opts = { status: "pending", period: "this_week", sortBy: "priority", groupBy: "subject", view: "compact" };
const prefs = args => call("task_view_preferences", args);
const shown = result => result._meta["epixodo/taskView"].settings;
assert.equal(shown(initialList).view, "list");
assert.equal((await prefs({ action: "save", ...opts })).preferences.view, "compact");
const weekly = await listForApp();
assert.deepEqual(shown(weekly), { ...opts, priority: "all" });
assert.deepEqual(JSON.parse(weekly.content[0].text), []);
assert.deepEqual(weekly._meta["epixodo/taskVersions"], {});
const once = await client.callTool({ name: "list_tasks", arguments: { view: "calendar", period: "all" } });
assert.equal(shown(once).view, "calendar");
assert.deepEqual(JSON.parse(once.content[0].text), [{ ...listedTask, subjects: [] }]);
assert.deepEqual(shown(await listForApp()), shown(weekly));
await prefs({ action: "save", view: "kanban" });
assert.equal((await prefs({ action: "get" })).preferences.period, "this_week");
assert.equal(shown(await listForApp()).view, "kanban");
await denied("task_view_preferences", { action: "save" });
await denied("list_tasks", { view: "invalid" });
user.agent_selection = ["list_tasks"];
assert.equal(shown(await listForApp()).groupBy, "none");
await denied("list_tasks", { groupBy: "subject" });
await denied("task_view_preferences", { action: "reset" });
user.agent_selection = ["list_tasks", "task_status"];
await denied("task_view_preferences", { action: "save", groupBy: "subject" });
await prefs({ action: "reset" });
assert.deepEqual(shown(await listForApp()), shown(initialList));
delete user.agent_selection;
async function operate(action, section, args = {}) {
  const result = await client.callTool({ name: "manage_workspace", arguments: { action, section, ...args } });
  assert.ok(!result.isError, result.content[0].text);
  return JSON.parse(result.content[0].text);
}
for (const section of Object.keys(emptyWorkspace())) {
  assert.equal((await operate("describe", section)).type, "object", section);
}
const pending = await operate("get", "tasks", { id: tasks[0].client_id });
assert.equal(pending.status, "pending");
assert.equal(version, pending.updatedAt);
const completion = await client.callTool({ name: "manage_workspace", arguments: {
  section: "tasks", action: "update", id: pending.id,
  fields: { status: "completed", completedAt: "2026-12-14T14:48:00Z" },
} });
const persisted = await operate("get", "tasks", { id: pending.id });
assert.equal(persisted.status, "completed");
assert.equal(persisted.completedAt, "2026-12-14T14:48:00.000Z");
assert.notEqual(persisted.updatedAt, pending.updatedAt);
assert.ok(!completion.isError, completion.content[0].text);
assert.equal(completion.content.length, 1);
assert.deepEqual(completion._meta["epixodo/taskUpdate"], {
  id: pending.id, status: "completed", updatedAt: persisted.updatedAt,
});
assert.deepEqual(JSON.parse(completion.content[0].text), persisted);
await denied("manage_workspace", { section: "tasks", action: "update", id: pending.id,
  fields: { status: "pending" }, expectedUpdatedAt: version });
assert.equal((await operate("get", "tasks", { id: pending.id })).status, "completed");
const normal = await operate("update", "tasks", { id: pending.id, fields: { priority: "normal" } });
assert.equal(normal.completedAt, persisted.completedAt);
assert.equal(normal.id, pending.id);
await operate("update", "tasks", { id: pending.id, fields: { status: "pending" } });

// A failed verification must not cause another PATCH, a false failure or a permission leak.
async function simulateSaveFault(fault) {
  const logs = [];
  const originalError = console.error;
  let patches = 0;
  let reads = 0;
  try {
    console.error = (...args) => logs.push(args);
    interceptRequest = (collection, method, data) => {
      if (collection === "tasks" && method === "PATCH") {
        patches++;
        if (fault === "reject") throw new Error("Injected write rejection");
        if (fault === "wrong-instant") data.completed_at = "2026-12-14T14:48:01Z";
      }
      // After tasks, the first subjects read verifies IDs. The next loads the saved workspace.
      if (patches && collection === "subjects" && method === "GET" && ++reads >= 2) {
        if (fault === "offline" || (fault === "transient" && reads === 2)) throw new Error("Injected readback failure");
      }
    };
    const result = await client.callTool({ name: "manage_workspace", arguments: {
      section: "tasks", action: "update", id: pending.id,
      fields: { status: "completed", completedAt: "2026-12-14T11:48:00-03:00" },
    } });
    assert.ok(!JSON.stringify(result).includes("Injected"));
    return { result, logs: JSON.stringify(logs), patches };
  } finally {
    interceptRequest = undefined;
    console.error = originalError;
  }
}
const rejected = await simulateSaveFault("reject");
assert.equal(rejected.result.isError, true);
assert.equal(rejected.result._meta?.["epixodo/taskUpdate"], undefined);
assert.match(rejected.logs, /Injected write rejection/);
assert.equal((await operate("get", "tasks", { id: pending.id })).status, "pending");
const recovered = await simulateSaveFault("transient");
assert.ok(!recovered.result.isError);
assert.equal(recovered.result._meta?.["epixodo/taskUpdate"], undefined);
assert.match(recovered.logs, /Injected readback failure/);
assert.deepEqual(JSON.parse(recovered.result.content[0].text), await operate("get", "tasks", { id: pending.id }));
const notice = JSON.parse(recovered.result.content[1].text);
assert.ok(notice.saved && notice.verified && notice.warning);
assert.equal(recovered.patches, 2, "only the normal two passes for tasks and parent links");
user.agent_selection = ["task_status"];
const unverified = await simulateSaveFault("offline");
assert.ok(!unverified.result.isError);
assert.deepEqual(JSON.parse(unverified.result.content[0].text), { updated: true, id: pending.id });
const offlineNotice = JSON.parse(unverified.result.content[1].text);
assert.ok(offlineNotice.saved && !offlineNotice.verified && offlineNotice.warning);
delete user.agent_selection;
const mismatch = await simulateSaveFault("wrong-instant");
assert.equal(mismatch.result.isError, true, "a genuinely different timestamp must still fail verification");
assert.match(mismatch.logs, /Normalized workspace verification failed/);
await operate("update", "tasks", { id: pending.id, fields: { status: "pending" } });
const foreign = { owner: "other-user", client_id: "foreign-account", id: "foreign-record" };
collections.set("finance_accounts", [foreign]);
const account = await operate("create", "financeAccounts", { fields: { name: "Banco", type: "bank", currency: "ARS" } });
assert.equal((await operate("list", "financeAccounts")).total, 1);
assert.equal(await operate("get", "financeAccounts", { id: foreign.client_id }), null);
const entry = await operate("create", "financeEntries", { fields: { accountId: account.id, kind: "expense", date: "2026-12-08", description: "Compra", amountMinor: 200 } });
assert.equal((await operate("update", "financeEntries", { id: entry.id, fields: { amountMinor: 350 } })).amountMinor, 350);
const blockedDelete = await client.callTool({ name: "manage_workspace", arguments: { action: "delete", section: "financeAccounts", id: account.id } });
assert.equal(blockedDelete.isError, true);
await operate("delete", "financeEntries", { id: entry.id });
const payment = await operate("create", "financeDuePayments", {fields: {accountId:account.id, description:"Luz", amountMinor:350, currency:"ARS", dueDate:"2026-12-08"}});
const expense = {paymentId:payment.id, fields:{accountId:account.id, description:"Luz", amountMinor:350, kind:"expense", date:"2026-12-08"}};
await denied("payment_expense", expense);
const paidUpdate = await operate("update","financeDuePayments",{id:payment.id, fields:{status:"paid", paidAt:"2026-12-14T11:48:00-03:00"}});
assert.equal(paidUpdate.paidAt, "2026-12-14T14:48:00.000Z");
const paid = await call("payment_expense", expense);
await denied("payment_expense", expense);
await operate("delete","financeEntries",{id:paid.ids[0]});
await operate("delete","financeDuePayments",{id:payment.id});
await operate("delete", "financeAccounts", { id: account.id });
assert.deepEqual(collections.get("finance_accounts"), [foreign]);
const history = await client.callTool({ name: "list_reviews", arguments: {} });
assert.deepEqual(JSON.parse(history.content[0].text), []);
async function call(name, args) {
  const result = await client.callTool({ name, arguments: args });
  assert.ok(!result.isError, result.content[0].text);
  return JSON.parse(result.content[0].text);
}
const course = await operate("create", "subjects", { fields: { name: "Matemática" } });
await operate("update", "tasks", { id: pending.id, fields: { subjectIds: [course.id] } });
assert.deepEqual((await call("list_tasks", { groupBy: "subject" }))[0].subjects, ["Matemática"]);
user.agent_selection = ["list_tasks", "task_status"];
assert.ok(!JSON.stringify(await listForApp()).includes("Matemática"));
await denied("list_tasks", { groupBy: "subject" });
delete user.agent_selection;
await operate("update", "tasks", { id: pending.id, fields: { subjectIds: [] } });
await operate("delete", "subjects", { id: course.id });
const date = "2026-12-08";
const goal = await operate("create", "idealDayGoals", { fields: { title: "Estudiar", date } });
assert.equal((await call("copy_goals", { date: "2026-12-09", goalIds: [goal.id] })).ids.length, 1);
const food = await operate("create", "nutritionFoods", { fields: {name: "Arroz", referenceQuantityMilli: 100000, unit: "g", energyKcalMilli: 50000} });
const meal = await operate("create", "nutritionPlanItems", { fields: {date, mealType: "lunch", sourceType: "food", sourceId: food.id, servingsMilli: 1000} });
assert.equal((await call("copy_meal", { itemId: meal.id, date: "2026-12-09" })).ids.length, 1);
assert.equal((await call("consume_meal", { itemId: meal.id })).ids.length, 1);
assert.equal((await call("nutrition_summary", { date })).consumed.energyKcalMilli, 50000);
assert.equal((await call("generate_shopping", { startDate: date, endDate: date })).ids.length, 1);
const list = (await operate("list","nutritionShoppingLists")).items[0];
user.agent_selection = ["shopping_check"];
const editList = { action:"update", section:"nutritionShoppingLists", id:list.id };
await denied("manage_workspace", {...editList, fields:{items:[]}});
await denied("manage_workspace", {...editList, fields:{items:[{...list.items[0],label:"No"}]}});
await call("manage_workspace", {...editList, fields:{items:[{...list.items[0],checked:true}]}});
delete user.agent_selection;
const capture = await operate("create","tasks",{fields:{title:"Agua",aiSuggestion:{type:"nutrition_hydration",date,amountMl:200}}});
const conversion = {captureId:capture.id,section:"nutritionHydrationEntries",fields:{date,amountMl:200}};
user.agent_selection = ["convert_capture"];
await denied("convert_capture",conversion);
user.agent_selection.push("nutritionHydrationEntries_create");
assert.equal((await call("convert_capture",conversion)).ids.length,1);
await denied("convert_capture",conversion);
delete user.agent_selection;
assert.deepEqual(await call("finance_summary", { month: "2026-12" }), []);
user.agent_selection = ["create_review"];
await call("save_review", { date, strength: "Logro", mistake: "", next_step: "" });
await denied("save_review", { date, strength: "Cambio", mistake: "", next_step: "" });
user.agent_selection = ["edit_review"];
await denied("save_review", { date: "2026-12-09", strength: "Otro", mistake: "", next_step: "" });
await call("save_review", { date, strength: "Cambio", mistake: "", next_step: "" });
delete user.agent_selection;
assert.deepEqual(await call("list_reviews", {}), [date]);
assert.deepEqual(await call("delete_review", { date }), { deleted: true });
const sent = await call("send_message", { content: "Una idea" });
const conversationId = sent.conversation.id;
assert.equal(sent.assistantMessage.content, "Respuesta local");
user.agent_selection = ["conversation_start", "conversation_list", "capture_text"];
await denied("send_message", { content: "Hola", conversationId });
await denied("list_conversations", { conversationId });
await denied("process_capture", { input: { base64: "YWJj", mimeType: "audio/webm" } });
user.agent_selection = ["conversation_reply", "conversation_read"];
await denied("send_message", { content: "Hola" });
await denied("list_conversations", {});
delete user.agent_selection;
assert.equal((await call("rename_conversation", { conversationId, title: "Mi charla" })).title, "Mi charla");
assert.deepEqual(await call("delete_conversation", { conversationId }), { deleted: true });
assert.deepEqual(await call("list_conversations", {}), []);
assert.equal((await call("process_capture", { input: { text: "Revisar agenda" } })).title, "Planificar el lunes");
assert.equal((await call("reminder_subscription", { input: { action: "status" } })).enabled, false);
const deniedArea = await client.callTool({ name: "manage_workspace", arguments: { section: "users", action: "list" } }).catch(() => null);
assert.ok(deniedArea === null || deniedArea.isError);
user.agent_selection = grantIds.filter(isReadOnly);
const readOnlyList = await listForApp();
assert.equal(readOnlyList._meta?.["epixodo/taskVersions"], undefined);
assert.equal(JSON.parse(readOnlyList.content[0].text)[0].id, pending.id);
await denied("copy_meal", { itemId: meal.id, date });
await denied("manage_workspace", { action: "update", section: "tasks", id: tasks[0].client_id, fields: {status:"completed"} });
user.agent_selection = ["list_tasks", "task_status"];
const editableList = await listForApp();
const reopen = { action: "update", section: "tasks", id: pending.id, fields: { status: "pending" },
  expectedUpdatedAt: editableList._meta["epixodo/taskVersions"][pending.id] };
const reopened = await client.callTool({ name: "manage_workspace", arguments: reopen });
assert.deepEqual(JSON.parse(reopened.content[0].text), { id: pending.id, updated: true });
const afterReopen = await listForApp();
assert.equal(JSON.parse(afterReopen.content[0].text)[0].status, "pending");
const receipt = reopened._meta["epixodo/taskUpdate"];
assert.deepEqual(receipt, { id: pending.id, status: "pending", updatedAt: afterReopen._meta["epixodo/taskVersions"][pending.id] });
const toggleAgain = { ...reopen, fields: { status: "completed" }, expectedUpdatedAt: receipt.updatedAt };
const toggled = await client.callTool({ name: "manage_workspace", arguments: toggleAgain });
assert.equal(toggled._meta["epixodo/taskUpdate"].status, "completed");
await denied("manage_workspace", toggleAgain);
user.agent_selection = ["task_status", "financeEntries_read"];
assert.deepEqual((await client.listResources()).resources, []);
await assert.rejects(client.readResource({ uri }), /Resource not found/i);
await denied("list_tasks", {});
assert.deepEqual(await names(), ["manage_workspace"]);
await denied("read_finances", {});
await denied("manage_workspace", { action: "list", section: "financeAccounts" });
assert.deepEqual((await operate("describe", "tasks")).editableFields.sort(), ["completedAt", "status"]);
const taskId = tasks[0].client_id;
await denied("manage_workspace", { action: "update", section: "tasks", id: taskId, fields: {status:"completed", title:"No"} });
const writeOnly = await client.callTool({ name: "manage_workspace", arguments: {
  action: "update", section: "tasks", id: taskId, fields: { status: "completed" },
} });
assert.deepEqual(JSON.parse(writeOnly.content[0].text), { updated: true, id: taskId });
assert.equal(writeOnly._meta?.["epixodo/taskUpdate"], undefined);
user.agent_selection = ["tasks_edit", "tasks_read"];
await denied("manage_workspace", { action: "update", section: "tasks", id:taskId, fields: {priority:"high"} });
assert.equal((await operate("update","tasks",{id:taskId, fields:{title:"Cambio"}})).status, "completed");
user.agent_selection = [...operationGrants("tasks", "read"), "finances_create", "reminder_status"];
assert.deepEqual(await names(), ["list_tasks", "manage_workspace", "reminder_subscription"]);
const schema = (await client.listTools()).tools.find((t) => t.name === "manage_workspace").inputSchema;
assert.deepEqual(schema.properties.section.enum.sort(), ["tasks", "financeAccounts", "financeEntries", "financeDuePayments"].sort());
assert.equal((await operate("list", "tasks")).total, 1);
await denied("manage_workspace", { action: "create", section: "tasks", fields: { title: "Bloqueada" } });
await denied("manage_workspace", { action: "list", section: "financeAccounts" });
await denied("manage_workspace", { action: "describe", section: "nutritionProfile" });
await denied("create_task", { title: "Bloqueada" });
await denied("read_finances", {});
await denied("reminder_subscription", { input: { action: "unregister", deviceKey: "0".repeat(64) } });
const created = await operate("create", "financeAccounts", { fields: { name: "Prueba", type: "bank", currency: "ARS" } });
user.agent_selection = ["finances_update"];
assert.deepEqual(await operate("update", "financeAccounts", { id: created.id, fields: { name: "Cambio" } }), { updated: true, id: created.id });
await denied("manage_workspace", { action: "delete", section: "financeAccounts", id: created.id });
user.agent_selection = [];
assert.deepEqual(await names(), []);
await denied("manage_workspace", { action: "list", section: "tasks" });
user.agent_selection = ["read_review", "list_tasks", "tasks_read"];
user.agent_tools = ["read_review", "list_tasks"];
assert.deepEqual(await names(), ["list_tasks", "read_review"]);
delete user.agent_selection;
user.agent_tools = ["manage_workspace", "reminder_subscription"];
assert.deepEqual(await names(), ["list_expectations", "manage_workspace", "read_agenda", "read_finances", "read_nutrition", "reminder_subscription"]);
await operate("delete", "financeAccounts", { id: created.id });
user.agent_tools = ["create_task", "read_review", "manage_workspace"];
user.block_workspace = true;
assert.deepEqual(await names(), ["read_review"]);
async function denied(name, args) {
  try {
    const result = await client.callTool({ name, arguments: args });
    assert.equal(result.isError, true);
  } catch (error) {
    assert.match(error.message, /not found|unknown tool/i);
  }
}
await denied("create_task", { title: "Sin permiso" });
await denied("manage_workspace", { action: "list", section: "tasks" });
assert.equal(tasks.length, 1);
user.agent_tools = [];
assert.deepEqual(await names(), []);
await denied("read_review", { date: "2026-12-08" });
const second = await rotateKey(owner);
assert.notEqual(second, first);
assert.equal((await handleMcp(post({ authorization: "Bearer " + first }))).status, 401);
await revokeKey(owner);
assert.equal((await handleMcp(post({ authorization: "Bearer " + second }))).status, 401);
await client.close();
console.log(`Cliente MCP ${legacy ? "v1" : "v2"} verificado: permisos efectivos, propietario, revocación y rotación.`);
