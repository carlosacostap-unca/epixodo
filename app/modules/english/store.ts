import { deflateRawSync, inflateRawSync } from "node:zlib";
import { pocketBaseRequest } from "../../lib/pocketbase-server";
import { withWorkspaceWrite } from "../../lib/workspace-write";
import { newDay, type Day, type Report } from "./day";
import { readProgress, type Progress } from "./progress";

const path = "/api/collections/english_practice_days/records";
type StoredProgress = Progress | { deflateV1: string };
type StoredDay = Omit<Day, "progress"> & { id: string; progress: StoredProgress };

// Keep small days human-readable and the full course within the 8 KiB JSON field.
export function packProgress(progress: Progress): StoredProgress {
  const json = JSON.stringify(progress);
  if (Buffer.byteLength(json) < 7168) return progress;
  return { deflateV1: deflateRawSync(json).toString("base64") };
}

export function unpackProgress(stored?: StoredProgress) {
  if (!stored || !("deflateV1" in stored)) return readProgress(JSON.stringify(stored));
  const json = inflateRawSync(Buffer.from(stored.deflateV1, "base64"), { maxOutputLength: 65536 }).toString("utf8");
  if (!JSON.parse(json)?.results) throw new Error("Progreso de inglés inválido");
  return readProgress(json);
}

async function list(owner: string, condition: string, count: number) {
  const params = new URLSearchParams({
    filter: "owner = " + JSON.stringify(owner) + " && " + condition,
    sort: "-practice_date", perPage: String(count),
    fields: "id,practice_date,active_seconds,voice_turns,progress,revision",
  });
  const { items } = await pocketBaseRequest<{ items: StoredDay[] }>(path + "?" + params);
  return items;
}

export async function report(owner: string, date: string): Promise<Report> {
  const days = await list(owner, "practice_date <= " + JSON.stringify(date), 7);
  const last = days[0];
  const progress = unpackProgress(last?.progress);
  const day = newDay(date, progress);
  if (last?.practice_date === date) {
    day.active_seconds = last.active_seconds;
    day.voice_turns = last.voice_turns;
    day.revision = last.revision;
  }
  const history = days.map(({ practice_date, active_seconds, voice_turns }) => ({ practice_date, active_seconds, voice_turns }));
  return { day, history, started: Boolean(last) };
}

export function saveDay(owner: string, day: Day, previous: string) {
  return withWorkspaceWrite("english:" + owner, async () => {
    const [saved] = await list(owner, "practice_date = " + JSON.stringify(day.practice_date), 1);
    if (saved?.revision === day.revision) return true;
    if ((saved?.revision ?? "") !== previous || (saved && (day.active_seconds < saved.active_seconds ||
        day.voice_turns < saved.voice_turns))) return false;
    const result = await pocketBaseRequest<StoredDay>(saved ? path + "/" + saved.id : path, {
      method: saved ? "PATCH" : "POST", body: { ...day, owner, progress: packProgress(day.progress) },
    });
    if (result.revision !== day.revision) throw new Error("No se confirmó el guardado de Inglés.");
    return true;
  });
}
