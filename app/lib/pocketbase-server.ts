import { emptyWorkspace, isActiveTask, type WorkspaceData } from "./tasks";
import {
  getNormalizedWorkspace,
  getNormalizedDueReminders,
  hasVerifiedMigration,
  isNormalizedReminderCurrent,
  saveNormalizedWorkspace,
  type StoredDueReminder,
} from "./pocketbase-normalized";
import { normalizeWorkspaceData } from "./workspace-codec";
import { eventReminderDates, isDueItemReminder, reminderSchedule, taskReminderDates, type DueItemReminder, type ReminderDates } from "./item-reminders";

type PocketBaseAuth = {
  token: string;
  expiresAt: number;
};

type PocketBaseRecord = {
  id: string;
  key: string;
  data?: unknown;
};

let authCache: PocketBaseAuth | null = null;

function stripTrailingSlash(value: string) {
  return value.replace(/\/+$/, "");
}

function getPocketBaseUrl() {
  const url = process.env.POCKETBASE_URL || process.env.NEXT_PUBLIC_POCKETBASE_URL;

  if (!url) {
    throw new Error("Missing PocketBase URL.");
  }

  return stripTrailingSlash(url);
}

function getTokenExpiry(token: string) {
  try {
    const [, payload] = token.split(".");
    if (!payload) {
      return null;
    }

    const json = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof json.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}

export type PocketBaseRequestOptions = { method?: string; body?: unknown; auth?: boolean };

export class PocketBaseValidationError extends Error {
  readonly collection: string;
  readonly method: string;
  readonly fields: Record<string, string>;

  constructor(collection: string, method: string, data: Record<string, unknown>) {
    super("PocketBase 400: Failed to validate record.");
    this.collection = collection;
    this.method = method;
    // Never log request bodies, record values, filters or free-form server messages.
    this.fields = Object.fromEntries(Object.entries(data).flatMap(([field, detail]) => {
      if (!/^[a-zA-Z_]\w{0,63}$/.test(field)) return [];
      const code = detail && typeof detail === "object" && "code" in detail ? detail.code : null;
      return [[field, typeof code === "string" && /^validation_\w{1,80}$/.test(code) ? code : "invalid"]];
    }));
  }
}

export async function pocketBaseRequest<T>(
  apiPath: string,
  options: PocketBaseRequestOptions = {},
): Promise<T> {
  const url = new URL(apiPath, `${getPocketBaseUrl()}/`);
  const multipart = options.body instanceof FormData ? options.body : undefined;
  const headers: HeadersInit = options.body && !multipart ? { "Content-Type": "application/json" } : {};

  if (options.auth !== false) {
    const token = await getPocketBaseToken();
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method: options.method ?? "GET",
    headers,
    body: multipart ?? (options.body ? JSON.stringify(options.body) : undefined),
    cache: "no-store",
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const recordPath = url.pathname.match(/^\/api\/collections\/(\w+)\/records(?:\/[^/]+)?$/);
    if (response.status === 400 && recordPath && (options.method === "POST" || options.method === "PATCH")) {
      throw new PocketBaseValidationError(recordPath[1], options.method, payload?.data ?? {});
    }
    const message =
      typeof payload?.message === "string" ? payload.message : response.statusText;
    throw new Error(`PocketBase ${response.status}: ${message}`);
  }

  return payload as T;
}

// Keep the short-lived file token on the server. Callers must authorize the record first.
export async function protectedPocketBaseFile(collection: string, id: string, filename: string) {
  const { token } = await pocketBaseRequest<{ token: string }>("/api/files/token", { method: "POST" });
  const path = [collection, id, filename].map(encodeURIComponent).join("/");
  const url = new URL("/api/files/" + path, getPocketBaseUrl());
  url.searchParams.set("token", token);
  const response = await fetch(url, { cache: "no-store", redirect: "error" });
  if (!response.ok || !response.body) throw new Error("No se pudo descargar el comprobante.");
  return response.body;
}

async function getPocketBaseToken() {
  if (authCache && authCache.expiresAt > Date.now() + 30_000) {
    return authCache.token;
  }

  const existingToken = process.env.POCKETBASE_ADMIN_TOKEN || process.env.PB_AUTH_TOKEN;
  if (existingToken) {
    authCache = {
      token: existingToken,
      expiresAt: getTokenExpiry(existingToken) ?? Date.now() + 5 * 60_000,
    };
    return existingToken;
  }

  const email = process.env.POCKETBASE_ADMIN_EMAIL || process.env.PB_ADMIN_EMAIL;
  const password = process.env.POCKETBASE_ADMIN_PASSWORD || process.env.PB_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Missing PocketBase admin credentials.");
  }

  const body = { identity: email, password };
  const endpoints = [
    "/api/admins/auth-with-password",
    "/api/collections/_superusers/auth-with-password",
  ];
  let lastError: unknown = null;

  for (const endpoint of endpoints) {
    try {
      const result = await pocketBaseRequest<{ token: string }>(endpoint, {
        auth: false,
        method: "POST",
        body,
      });

      authCache = {
        token: result.token,
        expiresAt: getTokenExpiry(result.token) ?? Date.now() + 15 * 60_000,
      };

      return result.token;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("PocketBase authentication failed.");
}

function workspaceCollection() {
  return process.env.POCKETBASE_WORKSPACES_COLLECTION || "workspaces";
}

function workspaceKey() {
  return process.env.POCKETBASE_WORKSPACE_KEY || "default";
}

function quoteFilterValue(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

async function getWorkspaceRecord(): Promise<PocketBaseRecord | null> {
  const collection = workspaceCollection();
  const key = workspaceKey();
  const filter = encodeURIComponent(`key = "${quoteFilterValue(key)}"`);
  const result = await pocketBaseRequest<{ items?: PocketBaseRecord[] }>(
    `/api/collections/${encodeURIComponent(collection)}/records?perPage=1&filter=${filter}`,
  );

  return result.items?.[0] ?? null;
}

async function getLegacyWorkspace(): Promise<WorkspaceData> {
  const record = await getWorkspaceRecord();

  if (!record) {
    return emptyWorkspace();
  }

  return normalizeWorkspaceData(record.data);
}

async function saveLegacyWorkspace(workspace: WorkspaceData): Promise<WorkspaceData> {
  const collection = workspaceCollection();
  const key = workspaceKey();
  const data = normalizeWorkspaceData(workspace);
  const current = await getWorkspaceRecord();

  if (current) {
    const record = await pocketBaseRequest<PocketBaseRecord>(
      `/api/collections/${encodeURIComponent(collection)}/records/${encodeURIComponent(current.id)}`,
      {
        method: "PATCH",
        body: { data },
      },
    );
    return normalizeWorkspaceData(record.data);
  }

  const record = await pocketBaseRequest<PocketBaseRecord>(
    `/api/collections/${encodeURIComponent(collection)}/records`,
    {
      method: "POST",
      body: { key, data },
    },
  );

  return normalizeWorkspaceData(record.data);
}

function normalizedReadsEnabled() {
  return process.env.POCKETBASE_NORMALIZED_READS !== "false";
}

function normalizedWritesEnabled() {
  return process.env.POCKETBASE_NORMALIZED_WRITES !== "false";
}

function legacyFallbackEnabled() {
  return process.env.POCKETBASE_LEGACY_FALLBACK !== "false";
}

export async function getPocketBaseWorkspace(ownerId: string): Promise<WorkspaceData> {
  if (!ownerId) {
    throw new Error("An authenticated owner id is required.");
  }

  if (normalizedReadsEnabled()) {
    return normalizeWorkspaceData(await getNormalizedWorkspace(pocketBaseRequest, ownerId));
  }

  if (legacyFallbackEnabled() && await hasVerifiedMigration(pocketBaseRequest, ownerId)) {
    return getLegacyWorkspace();
  }

  return emptyWorkspace();
}

export async function countTasksForReminder(ownerId: string, date: string) {
  if (normalizedReadsEnabled()) {
    // Expectations share the tasks collection, with both task dates left empty.
    const owner = quoteFilterValue(ownerId);
    const day = quoteFilterValue(date);
    const filter = `owner = "${owner}" && status != "completed" && (do_on = "${day}" || due_on = "${day}")`;
    const query = new URLSearchParams({ perPage: "1", fields: "id", filter });
    const { totalItems } = await pocketBaseRequest<{ totalItems: number }>(`/api/collections/tasks/records?${query}`);
    return totalItems;
  }

  const { tasks } = await getPocketBaseWorkspace(ownerId);
  return tasks.filter((task) => isActiveTask(task) && (task.hacerEl === date || task.venceEl === date)).length;
}

export async function getDueItemReminders(ownerId: string, now: Date): Promise<(DueItemReminder | StoredDueReminder)[]> {
  if (normalizedReadsEnabled()) return getNormalizedDueReminders(pocketBaseRequest, ownerId, now);

  const { tasks, subjectEvents, financeDuePayments, expectations } = await getPocketBaseWorkspace(ownerId);
  const due: DueItemReminder[] = [];
  function add(kind: DueItemReminder["kind"], item: { id: string; reminder?: Parameters<typeof reminderSchedule>[0] }, title: string, dates: ReminderDates) {
    const schedule = reminderSchedule(item.reminder, dates);
    if (schedule && isDueItemReminder(schedule, now.getTime())) due.push({ ...schedule, kind, title, itemId: item.id });
  }
  for (const task of tasks) if (isActiveTask(task)) add("task", task, task.title, taskReminderDates(task));
  for (const event of subjectEvents) add("event", event, event.description, eventReminderDates(event));
  for (const payment of financeDuePayments) if (payment.status === "pending") add("payment", payment, payment.description, { date: payment.dueDate });
  for (const expectation of expectations) if (expectation.status === "pending") add("expectation", expectation, expectation.title, { date: expectation.expectedDate });
  return due;
}

export async function isItemReminderCurrent(ownerId: string, reminder: DueItemReminder | StoredDueReminder, now: Date) {
  if ("source" in reminder) {
    return isNormalizedReminderCurrent(pocketBaseRequest, ownerId, reminder);
  }
  const due = await getDueItemReminders(ownerId, now);
  return due.some(({ itemId, kind, scheduledAt }) =>
    itemId === reminder.itemId && kind === reminder.kind && scheduledAt === reminder.scheduledAt);
}

export async function savePocketBaseWorkspace(
  ownerId: string,
  workspace: WorkspaceData,
): Promise<WorkspaceData> {
  if (!ownerId) {
    throw new Error("An authenticated owner id is required.");
  }

  const normalized = normalizeWorkspaceData(workspace);
  if (normalizedWritesEnabled()) {
    return normalizeWorkspaceData(
      await saveNormalizedWorkspace(pocketBaseRequest, ownerId, normalized),
    );
  }

  if (legacyFallbackEnabled() && await hasVerifiedMigration(pocketBaseRequest, ownerId)) {
    return saveLegacyWorkspace(normalized);
  }

  throw new Error("PocketBase normalized writes are disabled for this user.");
}
