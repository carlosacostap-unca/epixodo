import assert from "node:assert/strict";
import {
  createSubject,
  createSubjectDeliverable,
  createSubjectPhase,
  getReviewedUnassignedTasks,
  getSubjectTasks,
  getTodayTasks,
  getUpcomingTasks,
  isTaskFromPreviousDays,
  normalizeTaskDraft,
  updateTaskStatus,
} from "../app/lib/tasks.ts";
import {
  preparePlanningTask,
  preparePlanningTaskPatch,
  rescheduleTaskPatch,
  rescheduleAgendaTasks,
  taskAssignmentError,
} from "../app/modules/planning/task-operations.ts";

const area = createSubject("Trabajo");
const branch = createSubject("Informes", "none", area.id);
const other = createSubject("Operaciones");
const phase = createSubjectPhase(area.id, { name: "Borrador" }, 0);
const deliverable = createSubjectDeliverable(area.id, { name: "Informe", description: "Versión inicial" });
const planning = { tasks: [], subjects: [area, branch, other], phases: [phase], deliverables: [deliverable] };
const original = preparePlanningTask(planning, {
  title: "Preparar informe", subjectIds: [area.id], phaseId: phase.id, deliverableId: deliverable.id,
});
const reviewed = { ...original, subjectIds: [], phaseId: null, deliverableId: null, inboxReviewed: true };
assert.equal(getReviewedUnassignedTasks([reviewed])[0].id, reviewed.id);
assert.match(taskAssignmentError(planning, ["asunto-eliminado"]), /ya no está disponible/);
assert.equal(taskAssignmentError(planning, [branch.id, other.id]), undefined);

const assigned = preparePlanningTaskPatch(planning, reviewed, { subjectIds: [branch.id, other.id, branch.id] });
assert.equal(assigned.id, reviewed.id);
assert.deepEqual(assigned.subjectIds, [branch.id, other.id]);
assert.equal(assigned.inboxReviewed, true);
assert.deepEqual(getReviewedUnassignedTasks([assigned]), []);
assert.deepEqual(getSubjectTasks([assigned], planning.subjects, area.id), [assigned]);
assert.deepEqual(getSubjectTasks([assigned], planning.subjects, other.id), [assigned]);

const joint = preparePlanningTaskPatch(planning, original, { subjectIds: [area.id, other.id] });
assert.equal(joint.phaseId, phase.id);
assert.equal(joint.deliverableId, deliverable.id);
const moved = preparePlanningTaskPatch(planning, joint, { subjectIds: [other.id] });
assert.equal(moved.phaseId, null);
assert.equal(moved.deliverableId, null);
const completed = preparePlanningTaskPatch(planning, moved, { status: "completed" });
assert.ok(completed.completedAt);
assert.deepEqual(getSubjectTasks([completed], planning.subjects, other.id), []);
assert.deepEqual(getSubjectTasks([completed], planning.subjects, other.id, true), [completed]);

const today = "2026-01-01";
const past = "2025-12-31";
const future = "2026-01-02";
const scheduled = normalizeTaskDraft({ title: "Programada", hacerEl: today });
const due = normalizeTaskDraft({ title: "Vence hoy", venceEl: today });
const delayed = normalizeTaskDraft({ title: "En curso", status: "in_progress", hacerEl: past, venceEl: future });
const overdue = normalizeTaskDraft({ title: "Vencida", status: "waiting", venceEl: past });
const mixed = normalizeTaskDraft({ title: "Dos fechas", hacerEl: past, venceEl: today });
const child = normalizeTaskDraft({ title: "Subtarea", parentTaskId: scheduled.id, hacerEl: past });
const previous = [delayed, overdue, mixed, child];
const agenda = getTodayTasks([
  scheduled, due, ...previous,
  normalizeTaskDraft({ title: "Sin fecha" }),
  normalizeTaskDraft({ title: "Futura", hacerEl: future, venceEl: future }),
  normalizeTaskDraft({ title: "Terminada", status: "completed", hacerEl: past, venceEl: past }),
], today);
assert.equal(agenda.length, 6);
assert.deepEqual(new Set(agenda.filter((task) => isTaskFromPreviousDays(task, today))), new Set(previous));
assert.deepEqual(new Set(agenda.filter((task) => !isTaskFromPreviousDays(task, today))), new Set([scheduled, due]));
assert.deepEqual(getTodayTasks([child], today), [child]);
assert.deepEqual(getTodayTasks([updateTaskStatus(child, "completed")], today), []);
assert.deepEqual(getTodayTasks([{ ...child, hacerEl: future }], today), []);

const reminder = { anchor: "planned", daysOffset: 0, time: "09:00", timeZone: "America/Argentina/Buenos_Aires" };
const planned = { ...delayed, reminder };
const previousChange = (date, moveDeadlines) => ({ group: "previous", date, moveDeadlines });
const toToday = rescheduleTaskPatch(planned, today, previousChange(today, false));
assert.deepEqual(toToday, { hacerEl: today });
const nowPlanned = preparePlanningTaskPatch(planning, planned, toToday);
assert.equal(isTaskFromPreviousDays(nowPlanned, today), false);
assert.deepEqual(getTodayTasks([nowPlanned], today), [nowPlanned]);
assert.equal(nowPlanned.venceEl, future);
assert.equal(nowPlanned.status, planned.status);
assert.equal(nowPlanned.id, planned.id);
assert.deepEqual(nowPlanned.reminder, reminder);

const nextDate = rescheduleTaskPatch(child, today, previousChange(future, false));
const nextChild = preparePlanningTaskPatch(planning, child, nextDate);
assert.equal(nextChild.parentTaskId, scheduled.id);
assert.deepEqual(getTodayTasks([nextChild], today), []);
assert.deepEqual(getUpcomingTasks([nextChild], today), [nextChild]);
assert.deepEqual(rescheduleTaskPatch(overdue, today, previousChange(today, true)), { hacerEl: today, venceEl: today });
assert.deepEqual(rescheduleTaskPatch(overdue, today, previousChange(future, false)), { hacerEl: future });
assert.deepEqual(rescheduleTaskPatch(mixed, today, previousChange(future, true)), { hacerEl: future, venceEl: future });
assert.deepEqual(rescheduleTaskPatch(delayed, today, previousChange(today, true)), { hacerEl: today });
for (const invalid of [past, "", "2026-02-30"]) {
  assert.equal(rescheduleTaskPatch(delayed, today, previousChange(invalid, false)), null);
}
assert.equal(rescheduleTaskPatch(updateTaskStatus(child, "completed"), today, previousChange(today, false)), null);
assert.equal(rescheduleTaskPatch(scheduled, today, previousChange(future, false)), null);

const finished = updateTaskStatus(normalizeTaskDraft({ title: "Terminada", hacerEl: past }), "completed");
const capture = normalizeTaskDraft({ title: "Entrada", hacerEl: past, aiSuggestion: { kind: "task" } });
const batch = [planned, overdue, child, mixed, scheduled, finished, capture];
const ids = [planned.id, overdue.id, child.id, child.id, scheduled.id, finished.id, capture.id, "missing"];
const savedAt = new Date("2026-01-01T15:00:00Z");
const batchToday = rescheduleAgendaTasks(batch, ids, today, previousChange(today, true), savedAt);
assert.deepEqual(batchToday.slice(0, 3), [
  { ...planned, hacerEl: today, updatedAt: savedAt.toISOString() },
  { ...overdue, hacerEl: today, venceEl: today, updatedAt: savedAt.toISOString() },
  { ...child, hacerEl: today, updatedAt: savedAt.toISOString() },
]);
for (let i = 3; i < batch.length; i++) assert.equal(batchToday[i], batch[i]);
const batchFuture = rescheduleAgendaTasks(batch, ids, today, previousChange(future, false));
assert.equal(batchFuture[1].venceEl, past);
assert.equal(batchFuture[1].hacerEl, future);
assert.deepEqual(getUpcomingTasks(batchFuture, today).map((t) => t.id).sort(), [planned.id, overdue.id, child.id].sort());
assert.deepEqual(rescheduleAgendaTasks(batch, ids, today, previousChange(past, true)), batch);
assert.deepEqual(rescheduleAgendaTasks(batch, [], today, previousChange(future, true)), batch);

const todayChange = { group: "today", date: future, moveDeadlines: true };
const todayChild = { ...child, hacerEl: today, venceEl: "2026-01-05", reminder, status: "in_progress" };
const todayBatch = [scheduled, due, todayChild, mixed, overdue, finished, capture];
const todayIds = [due.id, todayChild.id, mixed.id, overdue.id];
const shifted = rescheduleAgendaTasks(todayBatch, todayIds, today, todayChange, savedAt);
assert.deepEqual(shifted[1], { ...due, hacerEl: future, venceEl: future, updatedAt: savedAt.toISOString() });
assert.deepEqual(shifted[2], { ...todayChild, hacerEl: future, updatedAt: savedAt.toISOString() });
assert.deepEqual(getTodayTasks(shifted, today), getTodayTasks([scheduled, mixed, overdue, capture], today));
assert.deepEqual(getUpcomingTasks(shifted, today).map((task) => task.id).sort(), [due.id, todayChild.id].sort());
const keptDue = rescheduleTaskPatch(due, today, { ...todayChange, moveDeadlines: false });
assert.deepEqual(keptDue, { hacerEl: future });
assert.equal(getTodayTasks([{ ...due, ...keptDue }], today).length, 1);
for (const date of [past, today, "", "2026-02-30"]) {
  assert.deepEqual(rescheduleAgendaTasks(todayBatch, todayIds, today, { ...todayChange, date }), todayBatch);
}
assert.deepEqual(rescheduleTaskPatch(scheduled, today, todayChange), { hacerEl: future });

const mixedChange = { ...todayChange, group: "mixed" };
const later = normalizeTaskDraft({ title: "Más adelante", hacerEl: future });
const undated = normalizeTaskDraft({ title: "Sin programar" });
const combined = [...todayBatch, later, undated];
const combinedIds = [...todayIds, due.id, finished.id, capture.id, later.id, undated.id, "missing"];
const movedTogether = rescheduleAgendaTasks(combined, combinedIds, today, mixedChange, savedAt);
for (const index of [1, 2, 3, 4]) {
  const task = combined[index];
  assert.deepEqual(movedTogether[index], {
    ...task, hacerEl: future, venceEl: index === 2 ? task.venceEl : future, updatedAt: savedAt.toISOString(),
  });
}
for (const index of [0, 5, 6, 7, 8]) assert.equal(movedTogether[index], combined[index]);
assert.deepEqual(getTodayTasks(movedTogether, today), getTodayTasks([scheduled, capture], today));
const keptDeadlines = rescheduleAgendaTasks(combined, combinedIds, today, { ...mixedChange, moveDeadlines: false });
assert.deepEqual(keptDeadlines.map((task) => task.venceEl), combined.map((task) => task.venceEl));
assert.equal(keptDeadlines[1].hacerEl, future);
assert.equal(keptDeadlines[4].hacerEl, future);
for (const date of [today, past, "2026-02-30"]) {
  assert.deepEqual(rescheduleAgendaTasks(combined, combinedIds, today, { ...mixedChange, date }), combined);
}

console.log("Planning assignments, lists and individual and bulk rescheduling passed.");
