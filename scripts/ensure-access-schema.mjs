import { pocketBaseRequest as request } from "../app/lib/pocketbase-server.ts";
import { areaIds, grantIds } from "../app/lib/access.ts";
import { normalizedSchema, normalizedAccessRules, createRule, ownerRule } from "./normalized-schema-manifest.mjs";

const usersName = process.env.POCKETBASE_USERS_COLLECTION || "users";
const users = await request(`/api/collections/${encodeURIComponent(usersName)}`);
const toolsOnly = process.argv[2] === "--tools-only";
const toolIds = [...grantIds, "manage_workspace", "reminder_subscription"];
const protectedFields = [
  ...[...areaIds.map((id) => "block_" + id), "access_admin"].map((name) => ({ name, type: "bool" })),
  { name: "agent_tools", type: "select", maxSelect: toolIds.length, values: toolIds },
];
function extend(rule, restriction) {
  if (rule === null || rule.includes(restriction)) return rule;
  return rule ? `(${rule}) && ${restriction}` : restriction;
}
const protectedUpdate = protectedFields.map(({ name }) => `@request.body.${name}:changed = false`).join(" && ");
const protectedCreate = [
  "@request.body.id:isset = false",
  "@request.body.access_admin:isset = false",
  "@request.body.agent_tools:isset = false",
  ...areaIds.map((id) => `@request.body.block_${id} = true`),
].join(" && ");
const fields = [...users.fields];
for (const wanted of protectedFields) {
  const existing = fields.find((f) => f.name === wanted.name);
  if (!existing) fields.push(wanted);
  else if (wanted.name === "agent_tools" && existing.type === "select" &&
      existing.values.every((value) => toolIds.includes(value)) && existing.maxSelect <= toolIds.length) {
    fields[fields.indexOf(existing)] = { ...existing, values: toolIds, maxSelect: toolIds.length };
  }
  else if (Object.entries(wanted).some(([k,v]) => JSON.stringify(existing[k]) !== JSON.stringify(v))) {
    throw new Error(`Campo incompatible: ${usersName}.${wanted.name}`);
  }
}
const selection = users.fields.find(({ name }) => name === "agent_selection");
if (!selection) fields.push({ name: "agent_selection", type: "json", maxSize: 8192 });
else if (selection.type !== "json" || selection.hidden || selection.required) {
  throw new Error("Campo incompatible: agent_selection");
}
const userRules = {
  createRule: extend(users.createRule, protectedCreate),
  updateRule: extend(users.updateRule, protectedUpdate),
  manageRule: extend(users.manageRule, protectedUpdate),
};
if (toolsOnly && (!users.fields.some((field) => field.name === "agent_tools") || fields.length !== users.fields.length + (selection ? 0 : 1) ||
      Object.entries(userRules).some(([key, value]) => users[key] !== value))) {
  throw new Error("Primero se requiere el esquema de acceso de Epixodo.");
}
userRules.createRule = extend(userRules.createRule, "@request.body.agent_selection:isset = false");
for (const key of ["updateRule", "manageRule"]) {
  userRules[key] = extend(userRules[key], "@request.body.agent_selection:changed = false");
}
if (JSON.stringify(fields) !== JSON.stringify(users.fields) || Object.entries(userRules).some(([k,v]) => users[k] !== v)) {
  await request(`/api/collections/${users.id}`, { method: "PATCH", body: { fields, ...userRules } });
}
if (toolsOnly) {
  const verified = await request(`/api/collections/${users.id}`);
  const field = verified.fields.find((item) => item.name === "agent_tools");
  if (field?.maxSelect !== toolIds.length || !toolIds.every((id) => field.values.includes(id)) ||
      !verified.fields.some((item) => item.name === "agent_selection" && item.type === "json") ||
      Object.entries(userRules).some(([key, value]) => verified[key] !== value)) {
    throw new Error("No se pudo verificar el catálogo de permisos MCP.");
  }
  console.log(`Catálogo MCP verificado: ${toolIds.length} opciones disponibles.`);
  process.exit(0);
}

const name = "agent_credentials";
const rules = Object.fromEntries(["listRule","viewRule","createRule","updateRule","deleteRule"].map((key) => [key, null]));
const keyFields = [
  { name: "owner", type: "relation", collectionId: users.id, maxSelect: 1, required: true, cascadeDelete: true },
  { name: "digest", type: "text", required: true, min: 64, max: 64, pattern: "^[a-f0-9]{64}$" },
];
const indexes = ["owner", "digest"].map((field) => `CREATE UNIQUE INDEX idx_agent_key_${field} ON ${name} (${field})`);
let keys;
try {
  keys = await request(`/api/collections/${name}`);
} catch (error) {
  if (!error.message.startsWith("PocketBase 404:")) throw error;
  keys = await request("/api/collections", { method: "POST", body: { name, type: "base", fields: keyFields, indexes, ...rules } });
}
const indexText = (s) => s.toLowerCase().replace(/[\s`";]/g, "");
if (Object.keys(rules).some((k) => keys[k] !== null) ||
    keyFields.some((f) => Object.entries(f).some(([k,v]) => keys.fields.find(({name}) => name === f.name)?.[k] !== v)) ||
    indexes.some((s) => !keys.indexes.some((i) => indexText(i) === indexText(s)))) {
  throw new Error("Esquema incompatible para las credenciales MCP.");
}

for (const name of Object.keys(normalizedSchema)) {
  const collection = await request(`/api/collections/${name}`);
  const next = normalizedAccessRules(name);
  const patch = {};
  for (const [field, expected] of Object.entries(next)) {
    if (collection[field] === expected || collection[field] === null) continue;
    if (collection[field] !== (field === "createRule" ? createRule : ownerRule)) {
      throw new Error(`Revisá la regla personalizada ${name}.${field} antes de migrar.`);
    }
    patch[field] = expected;
  }
  if (Object.keys(patch).length) await request(`/api/collections/${collection.id}`, { method: "PATCH", body: patch });
}

const email = process.argv[2];
if (email) {
  const records = `/api/collections/${users.id}/records`;
  const params = new URLSearchParams({ filter: `email = ${JSON.stringify(email.trim().toLowerCase())}`, fields: "id,access_admin" });
  const { items } = await request(`${records}?${params}`);
  if (items.length !== 1) throw new Error("No se encontró la cuenta administradora indicada.");
  if (!items[0].access_admin) await request(`${records}/${items[0].id}`, { method: "PATCH", body: { access_admin: true } });
  console.log("Cuenta administradora verificada.");
}
console.log("Permisos de Epixodo y credenciales MCP preparados.");
