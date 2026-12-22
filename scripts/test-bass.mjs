import assert from "node:assert/strict";
import { mock } from "node:test";
import { blocks, goal, lessons } from "../app/modules/bass/course.ts";
import { pitch, position, progress } from "../app/modules/bass/practice.ts";

await import("./test-bass-curriculum.mjs");
await import("./test-bass-youtube.mjs");
await import("./test-bass-play-along.mjs");
await import("./test-bass-guides.mjs");
await import("./test-bass-guitar-pro.mjs");
await import("./test-bass-guitar-pro-player.mjs");
assert.equal(lessons.length, 100);
assert.equal(new Set(lessons.map(l => l.id)).size, 100);
assert.deepEqual(blocks.map(b => b.seconds), [300, 600, 300, 600]);
assert.equal(goal, 1800);
for (const lesson of lessons) {
  assert.ok(lesson.title && lesson.concept && lesson.objective && lesson.criterion && lesson.version);
  assert.equal(lesson.steps.filter(Boolean).length, 4);
  assert.ok(lesson.bpm >= 40 && lesson.bpm <= 200);
  for (const bar of lesson.bars) {
    assert.ok([4, 8, 16].includes(bar.length));
    for (const note of bar.filter(Boolean)) {
      assert.ok([1, 2, 3, 4].includes(note.string));
      assert.ok(Number.isInteger(note.fret) && note.fret >= 0 && note.fret <= 12);
    }
  }
}
assert.equal(lessons[0].bpm, 60);
assert.deepEqual(lessons[0].bars[0], [{string:4,fret:0}, null, {string:4,fret:0}, null]);
assert.equal(lessons[11].bars.length, 4);
assert.deepEqual([4,3,2,1].map(s => pitch(s, 0).label), ["Mi1 (E1)", "La1 (A1)", "Re2 (D2)", "Sol2 (G2)"]);
assert.deepEqual(pitch(4, 5), pitch(3, 0));
assert.equal(pitch(4, 12).label, "Mi2 (E2)");
assert.equal(pitch(4, 12).hz, pitch(4, 0).hz * 2);
assert.deepEqual([0,300,900,1200,1800].map(s => position(s).index), [0,1,2,3,4]);
assert.deepEqual(position(420), { index: 1, remaining: 480 });
assert.deepEqual(position(720), { index: 1, remaining: 180 });
const date = "2026-12-20";
const sample = { session_key: crypto.randomUUID(), practice_date: date, lesson_id: lessons[0].id,
  lesson_version: 1, active_seconds: 720, tempo_bpm: 60, notes: "privado", assessment: "learned" };
const another = { ...sample, lesson_id: lessons[1].id, active_seconds: 1080, assessment: "pending" };
const split = progress([another, sample], date);
assert.equal(split.today, goal);
assert.equal(split.offsets[another.lesson_id], 1080);
assert.equal(progress([sample, sample], date).next, another.lesson_id);
assert.equal(progress([{ ...sample, assessment: "review" }, sample], date).next, sample.lesson_id);
assert.deepEqual(progress([sample, sample], date).learned, [sample.lesson_id]);
assert.equal(progress([{...sample, active_seconds:1080}, sample], date).offsets[sample.lesson_id], 0);
assert.equal(progress([sample], "2026-12-21").today, 0);
assert.equal(progress(lessons.map(l => ({...sample, lesson_id:l.id})), date).next, undefined);
console.log("Curso, diapasón y progreso verificados.");

process.env.POCKETBASE_URL = "https://pb.test";
process.env.POCKETBASE_ADMIN_TOKEN = "test-only";
let user = null;
mock.module("../app/lib/auth.ts", { namedExports: { getAuthenticatedUser: async () => user } });
const { testDiscovery } = await import("./test-bass-discovery.mjs");
await testDiscovery(value=>{ user=value; });
user = null;
const { GET, PUT } = await import("../app/api/bass/route.ts");
const request = (data, query = "", headers = {}) => new Request("https://test.local/api/bass?date=" + date + query,
  { method: data ? "PUT" : "GET", body: JSON.stringify(data), headers });
const rows = [];
let lost = true;
let migrated = true;
globalThis.fetch = async (url, options) => {
  assert.equal(url.origin, "https://pb.test");
  if (url.pathname === "/api/collections/bass_practice_sessions") {
    return Response.json({fields:migrated?[{name:"practice_report",type:"json"}]:[]});
  }
  assert.equal(url.pathname, "/api/collections/bass_practice_sessions/records");
  if (options.method === "POST") {
    const body = JSON.parse(options.body);
    assert.equal(body.owner, user.id);
    rows.unshift(body);
    if (lost) { lost = false; throw new Error("lost response"); }
    return Response.json(body);
  }
  const params = url.searchParams;
  const filter = params.get("filter");
  assert.ok(filter.startsWith('owner = "' + user.id + '"'));
  const matches = rows.filter(row => filter.split(" && ").every(term => {
    const [field, value] = term.split(" = ");
    return row[field] === JSON.parse(value);
  }));
  const size = Number(params.get("perPage"));
  const offset = size * (Number(params.get("page")) - 1);
  const items = matches.slice(offset, offset + size).map(row => Object.fromEntries(
    params.get("fields").split(",").map(field => [field, row[field]])));
  return Response.json({ items, totalPages: Math.ceil(matches.length / size) });
};
for (const route of [GET, PUT]) assert.equal((await route(request())).status, 401);
user = {id:"first", policy:{areas:[]}};
for (const route of [GET, PUT]) assert.equal((await route(request())).status, 403);
user.policy.areas.push("workspace");
for (const invalid of [{ owner:"other" }, {active_seconds:0}, {active_seconds:1.5}, {tempo_bpm:201},
  {practice_date:"2026-02-30"}, {notes:"n".repeat(1001)}, {assessment:"invalid"}, {lesson_id:"missing"}, {lesson_version:2}]) {
  assert.equal((await PUT(request({...sample, ...invalid}))).status, 400);
}
assert.equal((await PUT(request(sample))).status, 200);
assert.equal((await PUT(request(sample))).status, 200);
assert.equal(rows.length, 1);
assert.equal((await PUT(request({...sample, notes:"changed"}))).status, 409);
const rest = {...sample, session_key:crypto.randomUUID(), active_seconds:1080};
assert.equal((await PUT(request({...rest, active_seconds:1081}))).status, 400);
assert.equal((await PUT(request(rest))).status, 200);
assert.equal((await PUT(request(rest))).status, 200);
assert.equal(rows.length, 2);
const today = await GET(request(undefined, "&summary=1"));
assert.match(today.headers.get("Cache-Control"), /private, no-store/);
assert.deepEqual(await today.json(), {date, today:1800, started:true, recommendation:lessons[1].title, learned:1, total:100, goal:1800});
rows.push(...Array.from({length:501}, () => ({...sample, owner:user.id, active_seconds:1})));
const all = await (await GET(request(undefined, "&page=34"))).json();
assert.equal(all.history.items.length, 8);
assert.equal(all.summary.total, 2301);
user.id = "second";
assert.equal((await (await GET(request())).json()).summary.total, 0);
assert.equal((await PUT(request(sample,"",{"X-Workspace-Owner":"first"}))).status, 403);
assert.equal((await PUT(request(sample))).status, 200);
assert.equal((await (await GET(request())).json()).summary.total, 720);
assert.equal((await PUT(request({...sample,practice_report:null}))).status,200);
const report={version:1,first:0,last:0,bpm:60,calibrated:true,notes:2,rests:2,unknown:0,missed:0,extra:0,pitchHits:2,rhythmHits:2,quiet:2,correct:4,streak:4};
const withReport={...sample,session_key:crypto.randomUUID(),practice_report:report};
for(const invalid of [{version:2},{first:-1},{last:1},{notes:3},{rests:0},{missed:1},{correct:3},{streak:3},
  {rhythmHits:-1},{pitchHits:2.1},{calibrated:false},{audio:"raw"},{comments:"x".repeat(4096)},{bpm:90.1},{extra:"3"}]) {
  assert.equal((await PUT(request({...withReport,practice_report:{...report,...invalid}}))).status,400);
}
migrated=false;
assert.equal((await PUT(request(withReport))).status,400);
migrated=true;
lost=true;
const before=rows.length;
assert.equal((await PUT(request(withReport))).status,200);
assert.equal((await PUT(request({...withReport,practice_report:Object.fromEntries(Object.entries(report).reverse())}))).status,200);
assert.equal((await PUT(request({...withReport,practice_report:undefined}))).status,409);
assert.equal((await PUT(request({...withReport,practice_report:{...report,bpm:45}}))).status,409);
assert.equal((await PUT(request({...sample,practice_report:report}))).status,409);
assert.equal(rows.length,before+1);
assert.deepEqual((await (await GET(request())).json()).history.items[0].practice_report,report);
assert.equal((await (await GET(request(undefined,"&summary=1"))).text()).includes("practice_report"),false);
user.id="first";
assert.equal((await (await GET(request())).json()).history.items.some(s=>s.practice_report),false);
user.id = "course";
for (const [index,lesson] of lessons.entries()) {
  const data = {...sample,lesson_id:lesson.id,lesson_version:lesson.version,session_key:crypto.randomUUID()};
  assert.equal((await PUT(request(data))).status,200,lesson.id);
  if (index===11 || index===99) {
    assert.equal((await PUT(request({...data,session_key:crypto.randomUUID()}))).status,200);
    const summary=await (await GET(request(undefined,"&summary=1"))).json();
    assert.equal(summary.learned,index+1);
    assert.equal(summary.recommendation,lessons[index+1]?.title ?? "Práctica libre");
  }
}
console.log("API, permisos, historial y reintentos verificados.");

await import("./test-bass-audio.mjs");
await import("./test-bass-band.mjs");
await import("./test-bass-songs.mjs");
await import("./test-bass-recording.mjs");
await import("./test-bass-ear.mjs");
await import("./test-bass-tuner.mjs");
await import("./test-bass-practice.mjs");
