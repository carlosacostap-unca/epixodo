import assert from "node:assert/strict";
import { mock } from "node:test";
import { policyFields, policyFromRecord } from "../app/lib/access.ts";

process.env.POCKETBASE_URL = "https://pb.test";
process.env.POCKETBASE_ADMIN_TOKEN = "test-only";
let session = null;
mock.module("../app/lib/auth.ts", { namedExports: { getAuthenticatedUser: async () => session } });
const { POST, PATCH } = await import("../app/api/users/route.ts");
const { POST: issueKey, PATCH: choose } = await import("../app/api/agent-key/route.ts");
const { GET: workspace, PUT: saveWorkspace } = await import("../app/api/workspace/route.ts");
const { GET: review, PUT: saveReview, DELETE: deleteReview } = await import("../app/api/daily-review/route.ts");
const { GET: conversations } = await import("../app/api/companion/conversations/route.ts");

let writes = 0;
let record;
globalThis.fetch = async (url, options) => {
  assert.equal(url.origin, "https://pb.test");
  assert.match(url.pathname, /^\/api\/collections\/users\/records(\/target)?$/);
  const data = JSON.parse(options.body);
  assert.equal(data.access_admin, undefined);
  writes++;
  record = { ...record, id: "target", ...data };
  return Response.json(record);
};
const req = (body, method = "POST", headers = {}) => new Request("https://epixodo.test/api/users", {
  method, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
});
const policy = { areas: ["journal"], tools: ["read_review"] };
const form = { name: "Persona", email: "user@example.test", password: "test-password", policy };
assert.equal((await POST(req(form))).status, 401);
session = { id: "admin", admin: false, view: "user", policy: { areas: [], tools: [] }, agentSelection: [] };
assert.equal((await POST(req(form))).status, 403);
assert.equal((await PATCH(req({id: "admin", policy}, "PATCH"))).status, 403);
for (const route of [workspace, saveWorkspace, review, saveReview, deleteReview, conversations]) {
  assert.equal((await route(req({}))).status, 403);
}
assert.equal((await issueKey(req({}, "POST", { "X-Workspace-Owner": "admin" }))).status, 403);
session.admin = true;
assert.equal((await POST(req(form))).status, 403);
assert.equal((await PATCH(req({ id: "target", policy }, "PATCH"))).status, 403);
assert.equal(writes, 0);
session.view = "admin";
assert.equal((await POST(req(form, "POST", { "Content-Type": "text/plain" }))).status, 415);
assert.equal((await PATCH(req({ id: "target", policy: { areas: [], tools: ["read_review"] } }, "PATCH"))).status, 400);
assert.equal(writes, 0);
const created = await POST(req({ ...form, access_admin: true }));
assert.equal(created.status, 201);
assert.deepEqual(await created.json(), { id: "target", name: form.name, email: form.email, policy });
const none = { areas: [], tools: [] };
assert.equal((await PATCH(req({ id: "target", policy: none }, "PATCH"))).status, 200);
assert.deepEqual(policyFromRecord(record), none);
assert.deepEqual(policyFromRecord(policyFields(policy)), policy);
const pick = (tools, owner = "target") => choose(req({ tools, id: "admin", access_admin: true }, "PATCH", { "X-Workspace-Owner": owner }));
session = null;
assert.equal((await pick([])).status, 401);
session = { id: "target", view: "user", policy, agentSelection: policy.tools };
assert.equal((await pick([], "another")).status, 409);
for (const invalid of [["edit_review"], ["tasks_read"], ["read_review", "read_review"], ["unknown"], null, "read_review"]) {
  assert.equal((await pick(invalid)).status, 400);
}
assert.equal(writes, 2);
const before = { ...record };
assert.deepEqual(await (await pick([])).json(), { tools: [] });
assert.deepEqual(record, { ...before, agent_selection: [] });
session.agentSelection = [];
assert.equal((await issueKey(req({}, "POST", { "X-Workspace-Owner": "target" }))).status, 403);
assert.deepEqual(await (await pick(policy.tools)).json(), { tools: policy.tools });
assert.deepEqual(record, { ...before, agent_selection: policy.tools });
session.policy = { areas: ["workspace", "journal"], tools: ["list_tasks", "read_review"] };
const additions = ["tasks_edit", "tasks_delete", "payment_status"];
assert.equal((await pick(additions)).status, 400);
session.admin = true;
assert.equal((await pick(["conversation_start"])).status, 400);
assert.equal((await pick(additions, "another")).status, 409);
assert.deepEqual(await (await pick(additions)).json(), {tools:additions});
assert.deepEqual(record.agent_tools, [...session.policy.tools, ...additions]);
assert.deepEqual(record.agent_selection, additions);
assert.equal(record.block_workspace, before.block_workspace);
console.log("Rutas web verificadas: administración, alta, permisos de áreas y delegación.");
