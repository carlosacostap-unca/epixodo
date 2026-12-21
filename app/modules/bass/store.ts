import { pocketBaseRequest } from "../../lib/pocketbase-server";
import { isDeepStrictEqual } from "node:util";
import { goal } from "./course";
import { progress, type Practice, type ProgressEntry } from "./practice";

export const bassCollection = "bass_practice_sessions";
const path = "/api/collections/" + bassCollection + "/records";
const sessionFields = "session_key,practice_date,lesson_id,lesson_version,active_seconds,tempo_bpm,assessment,notes,practice_report";

function list<T>(owner: string, fields: string, page: number, perPage: number, condition = "", sort = "-created,-id") {
  const params = new URLSearchParams({
    filter: "owner = " + JSON.stringify(owner) + condition, fields, sort, page: String(page), perPage: String(perPage),
  });
  return pocketBaseRequest<{items: T[]; totalPages: number}>(path + "?" + params);
}

export async function history(owner: string, page: number) {
  const { items, totalPages } = await list<Practice>(owner, sessionFields, page, 15, "", "-practice_date,-created,-id");
  return { items, totalPages };
}

export async function readProgress(owner: string, date: string, onlyLesson?: string) {
  const entries: ProgressEntry[] = [];
  const condition = onlyLesson ? " && practice_date = " + JSON.stringify(date) + " && lesson_id = " + JSON.stringify(onlyLesson) : "";
  for (let page = 1; ; page++) {
    const result = await list<ProgressEntry>(owner, "practice_date,lesson_id,active_seconds,assessment", page, 500, condition);
    entries.push(...result.items);
    if (page >= result.totalPages) return progress(entries, date);
  }
}

export async function savePractice(owner: string, data: Practice) {
  async function replay() {
    const [saved] = (await list<Practice>(owner, sessionFields, 1, 1, " && session_key = " + JSON.stringify(data.session_key))).items;
    if (!saved) return null;
    return sessionFields.split(",").every(field => {
      const key = field as keyof Practice;
      return isDeepStrictEqual(saved[key] ?? null, data[key] ?? null);
    }) ? "saved" : "conflict";
  }
  const previous = await replay();
  if (previous) return previous;
  // Older PocketBase schemas can silently discard unknown fields.
  if (data.practice_report) {
    const schema = await pocketBaseRequest<{fields: {name:string; type:string}[]}>("/api/collections/" + bassCollection);
    if (!schema.fields.some(f => f.name === "practice_report" && f.type === "json")) return "schema";
  }
  const { offsets } = await readProgress(owner, data.practice_date, data.lesson_id);
  if (data.active_seconds + (offsets[data.lesson_id] ?? 0) > goal) return await replay() ?? "duration";
  try {
    await pocketBaseRequest(path, { method: "POST", body: { ...data, owner } });
    return "saved";
  } catch (error) {
    // The unique index also covers two simultaneous retries of the same request.
    const concurrent = await replay();
    if (concurrent) return concurrent;
    throw error;
  }
}
