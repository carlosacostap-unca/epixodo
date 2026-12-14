import { type ReviewAnswers } from "./daily-review";
import { pocketBaseRequest } from "./pocketbase-server";

export const reviewCollection = "daily_reviews";
const records = `/api/collections/${reviewCollection}/records`;
type ReviewRecord = ReviewAnswers & { id: string; review_date: string };
type RecordPage<T> = { items: T[]; totalPages: number };

function ownerFilter(owner: string) {
  return `owner = ${JSON.stringify(owner)}`;
}

export async function readReview(owner: string, date: string, request = pocketBaseRequest) {
  const params = new URLSearchParams({
    filter: `${ownerFilter(owner)} && review_date = ${JSON.stringify(date)}`,
    perPage: "1", fields: "id,review_date,strength,mistake,next_step",
  });
  const result = await request<RecordPage<ReviewRecord>>(`${records}?${params}`);
  return result.items[0] ?? null;
}

export async function listReviewDates(owner: string, request = pocketBaseRequest) {
  const dates: string[] = [];
  const params = new URLSearchParams({ filter: ownerFilter(owner), fields: "review_date", sort: "-review_date", perPage: "500" });
  for (let page = 1; ; page++) {
    params.set("page", String(page));
    const result = await request<RecordPage<{ review_date: string }>>(`${records}?${params}`);
    dates.push(...result.items.map((item) => item.review_date));
    if (page >= result.totalPages) return dates;
  }
}

export async function deleteReview(owner: string, date: string, request = pocketBaseRequest) {
  const review = await readReview(owner, date, request);
  if (!review) return false;
  await request(`${records}/${review.id}`, { method: "DELETE" });
  return true;
}

export async function saveReview(owner: string, date: string, answers: ReviewAnswers, request = pocketBaseRequest, authorize?: (existing: boolean) => void) {
  const existing = await readReview(owner, date, request);
  authorize?.(Boolean(existing));
  if (existing) {
    await request(`${records}/${existing.id}`, { method: "PATCH", body: answers });
    return;
  }
  await request(records, { method: "POST", body: { owner, review_date: date, ...answers } });
}
