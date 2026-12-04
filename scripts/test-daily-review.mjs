import assert from "node:assert/strict";
import { emptyAnswers, parseReviewAnswers } from "../app/lib/daily-review.ts";
import { listReviewDates, readReview, saveReview } from "../app/lib/daily-review-store.ts";
import { workspaceHref } from "../app/lib/module-navigation.ts";

const first = { ...emptyAnswers, strength: "Escuché antes de responder." };
const second = { ...first, next_step: "Dejar el teléfono al conversar." };
assert.equal(workspaceHref("daily-review"), "/cierre-del-dia");
assert.equal(parseReviewAnswers(emptyAnswers), null);
assert.equal(parseReviewAnswers({ ...first, mistake: 12 }), null);
assert.equal(parseReviewAnswers({ ...first, mistake: " ".repeat(10001) }), null);
assert.deepEqual(parseReviewAnswers({ ...first, strength: "  " + first.strength + "  ", owner: "ajeno" }), first);

const rows = [];
async function request(path, options = {}) {
  const url = new URL(path, "http://localhost");
  if (options.method === "POST") {
    rows.push({ ...options.body, id: String(rows.length + 1) });
    return;
  }
  if (options.method === "PATCH") {
    const row = rows.find(({ id }) => url.pathname.endsWith("/" + id));
    assert.ok(row);
    Object.assign(row, options.body);
    return;
  }
  const filter = url.searchParams.get("filter");
  const match = /^owner = "([^"]+)"(?: && review_date = "([^"]+)")?$/.exec(filter);
  assert.ok(match, "every read must filter by owner");
  const items = rows.filter((row) => row.owner === match[1] && (!match[2] || row.review_date === match[2]));
  items.sort((a, b) => b.review_date.localeCompare(a.review_date));
  return { items, totalPages: 1 };
}

const day = "2026-12-04";
const yesterday = "2026-12-03";
await saveReview("ana", day, first, request);
await saveReview("ana", yesterday, first, request);
await saveReview("juan", day, first, request);
await saveReview("ana", day, second, request);
await saveReview("ana", day, second, request);
assert.equal(rows.length, 3);
assert.equal((await readReview("ana", day, request)).next_step, second.next_step);
assert.equal((await readReview("ana", yesterday, request)).next_step, "");
assert.equal((await readReview("juan", day, request)).next_step, "");
assert.deepEqual(await listReviewDates("ana", request), [day, yesterday]);
assert.deepEqual(await listReviewDates("juan", request), [day]);
assert.equal(await readReview("juan", yesterday, request), null);
console.log("Cierre diario: validación, historial, edición y separación por usuario verificados.");
