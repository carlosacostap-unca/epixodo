import { z } from "zod";
import { pocketBaseRequest } from "../../lib/pocketbase-server";
import { withWorkspaceWrite } from "../../lib/workspace-write";
import { isValidDateOnly } from "../../lib/tasks";
import { lessons } from "./course";
import { focusNotes, type Call, type CallDraft, type Note } from "./memory";
import { reviewDate } from "./review";
import { summarize } from "./tutor";

const path = "/api/collections/english_live_calls/records";
const fields = "id,call_key,practice_date,lesson,summary,created";
const date = z.string().refine(isValidDateOnly);
export const draftSchema = z.strictObject({
  call_key: z.uuid(), lesson: z.string().refine(id => lessons.some(item => item.id === id)), practice_date: date,
  lines: z.array(z.strictObject({
    speaker: z.enum(["student", "teacher"]), text: z.string().trim().min(1).max(32000),
    stage: z.int().min(0).max(4).optional(),
  })).min(1).max(900),
}).refine(data => data.lines.some(line => line.speaker === "student" && /[\p{L}\p{N}]/u.test(line.text)));
export const selectionSchema = z.strictObject({ call_key: z.uuid(), index: z.int().min(0).max(39) });
export const ratingSchema = selectionSchema.extend({ date, remembered: z.boolean() });
type Stored = Call & { id: string };

async function list(owner: string, condition: string, limit = 0) {
  const calls: Stored[] = [];
  for (let page = 1; ; page++) {
    const params = new URLSearchParams({
      filter: "owner = " + JSON.stringify(owner) + (condition ? " && " + condition : ""),
      sort: "-created,-id", fields, perPage: String(limit || 100), page: String(page),
    });
    const result = await pocketBaseRequest<{items: Stored[]; totalPages: number}>(path + "?" + params);
    calls.push(...result.items);
    if (limit || !result.items.length || !(page < result.totalPages)) return calls;
  }
}

export function history(owner: string, due?: string) {
  return list(owner, due ? 'next_due != "" && next_due <= ' + JSON.stringify(due) : "");
}

async function find(owner: string, key: string) {
  return (await list(owner, "call_key = " + JSON.stringify(key), 1))[0];
}

export async function memory(owner: string, lesson: string, selection?: z.infer<typeof selectionSchema>): Promise<Note[]> {
  if (selection) {
    const call = await find(owner, selection.call_key);
    const note = call?.lesson === lesson && call.summary.notes[selection.index];
    return note ? [note] : [];
  }
  return focusNotes(await list(owner, "", 8));
}

const nextDue = (summary: Call["summary"]) => summary.notes.map(note => note.due).sort()[0] ?? "";

export function saveCall(owner: string, draft: CallDraft) {
  return withWorkspaceWrite("english-call:" + owner + draft.call_key, async () => {
    const existing = await find(owner, draft.call_key);
    if (existing) return existing;
    const summary = await summarize(owner, draft);
    const { call_key, practice_date, lesson } = draft;
    return pocketBaseRequest<Stored>(path + "?fields=" + fields, {
      method: "POST", body: { owner, call_key, practice_date, lesson, summary, next_due: nextDue(summary) },
    });
  });
}

export function rateNote(owner: string, rating: z.infer<typeof ratingSchema>) {
  return withWorkspaceWrite("english-call:" + owner + rating.call_key, async () => {
    const call = await find(owner, rating.call_key);
    const note = call?.summary.notes[rating.index];
    if (!note) return null;
    if (note.due > rating.date) return call;
    note.step = rating.remembered ? Math.min(5, Math.max(1, note.step) + 1) : 1;
    note.due = reviewDate(rating.date, note.step);
    return pocketBaseRequest<Stored>(path + "/" + call.id + "?fields=" + fields, {
      method: "PATCH", body: { summary: call.summary, next_due: nextDue(call.summary) },
    });
  });
}
