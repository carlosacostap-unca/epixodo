import { createHash, randomBytes } from "node:crypto";
import { pocketBaseRequest } from "./pocketbase-server";
import { policyFromRecord, registeredTools, selectedGrants, type AccessPolicy } from "./access";

export const usersPath = `/api/collections/${encodeURIComponent(process.env.POCKETBASE_USERS_COLLECTION || "users")}/records`;
const keysPath = "/api/collections/agent_credentials/records";
export type Account = { id: string; email: string; name: string; policy: AccessPolicy };
type UserRecord = { id: string; email: string; name: string } & Record<string, unknown>;

export function account(record: UserRecord): Account {
  return { id: record.id, email: record.email, name: record.name, policy: policyFromRecord(record) };
}

export async function listAccounts() {
  const accounts: Account[] = [];
  for (let page = 1; ; page++) {
    const data = await pocketBaseRequest<{ items: UserRecord[]; totalPages: number }>(
      `${usersPath}?sort=email&perPage=200&page=${page}&fields=id,name,email,block_workspace,block_companion,block_journal,agent_tools`,
    );
    accounts.push(...data.items.map(account));
    if (page >= data.totalPages) return accounts;
  }
}

function digest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

async function findKey(filter: string) {
  const query = new URLSearchParams({ filter, fields: "id,owner", perPage: "1" });
  const data = await pocketBaseRequest<{ items: { id: string; owner: string }[] }>(`${keysPath}?${query}`);
  return data.items[0];
}

export function ownerKey(owner: string) {
  return findKey(`owner = ${JSON.stringify(owner)}`);
}

export async function rotateKey(owner: string) {
  const token = "epx_" + randomBytes(32).toString("base64url");
  const current = await ownerKey(owner);
  if (current) {
    await pocketBaseRequest(`${keysPath}/${current.id}`, { method: "PATCH", body: { digest: digest(token) } });
  } else {
    await pocketBaseRequest(keysPath, { method: "POST", body: { owner, digest: digest(token) } });
  }
  return token;
}

export async function revokeKey(owner: string) {
  const current = await ownerKey(owner);
  if (current) await pocketBaseRequest(`${keysPath}/${current.id}`, { method: "DELETE" });
}

export async function authenticateAgent(authorization: string | null) {
  const token = /^Bearer (epx_[A-Za-z0-9_-]{43})$/i.exec(authorization ?? "")?.[1];
  if (!token) return null;
  const key = await findKey(`digest = "${digest(token)}"`);
  if (!key) return null;
  const owner = await pocketBaseRequest<UserRecord>(`${usersPath}/${encodeURIComponent(key.owner)}`);
  const grants = selectedGrants(policyFromRecord(owner), owner.agent_selection);
  return { owner: owner.id, tools: registeredTools(grants), grants };
}
