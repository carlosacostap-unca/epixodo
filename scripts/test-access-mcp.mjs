import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { handleMcp } from "../app/lib/mcp-server.ts";
import { ownerKey, revokeKey, rotateKey } from "../app/lib/access-store.ts";
import { policyFromRecord, validPolicy } from "../app/lib/access.ts";

process.env.POCKETBASE_URL = "https://pb.test";
process.env.POCKETBASE_ADMIN_TOKEN = "test-only";
const owner = "testowner0000001";
const user = { id: owner, block_workspace: false, block_journal: false, block_companion: true, agent_tools: ["create_task", "read_review", "list_conversations"] };
let key;
const tasks = [];
assert.equal(validPolicy({ areas: ["journal"], tools: ["create_task"] }), false);
assert.equal(validPolicy({ areas: ["workspace"], tools: ["admin"] }), false);
assert.equal(validPolicy({ areas: ["workspace"], tools: ["create_task"] }), true);
assert.deepEqual(policyFromRecord({}).tools, []);

globalThis.fetch = async (url, options) => {
  assert.equal(url.origin, "https://pb.test");
  assert.equal(options.headers.Authorization, "Bearer test-only");
  const [, , , collection, , id] = url.pathname.split("/");
  const data = options.body && JSON.parse(options.body);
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
  if (collection === "tasks" && options.method === "POST") {
    assert.equal(data.owner, owner);
    tasks.push(data);
    return Response.json(data);
  }
  if (collection === "daily_reviews") {
    assert.ok(url.searchParams.get("filter").includes('owner = "' + owner + '"'));
    return Response.json({ items: [] });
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
const transport = new StreamableHTTPClientTransport(endpoint, {
  requestInit: { headers: { Authorization: "Bearer " + first } },
  fetch: (url, init) => handleMcp(new Request(url, init)),
});
const client = new Client({ name: "access-test", version: "1.0.0" });
await client.connect(transport);
const names = async () => (await client.listTools()).tools.map((tool) => tool.name).sort();
assert.deepEqual(await names(), ["create_task", "read_review"]);
await client.callTool({ name: "create_task", arguments: { title: "Tarea MCP", owner: "other-user" } });
assert.equal(tasks.length, 1);
assert.equal(tasks[0].title, "Tarea MCP");
assert.equal(tasks[0].owner, owner);
const review = await client.callTool({ name: "read_review", arguments: { date: "2026-12-08", owner: "other-user" } });
assert.equal(review.isError, undefined);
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
console.log("Cliente MCP verificado: permisos efectivos, propietario, revocación y rotación.");
