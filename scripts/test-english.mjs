import { mock } from "node:test";
import { phase, goal, newDay, reconcile, clock, stageAt, stages } from "../app/modules/english/day.ts";
import { dailyBase } from "../app/modules/english/daily.ts";
import { spokenPrompt, voiceCue, voicePhase, voiceTimeline } from "../app/modules/english/hands-free.ts";
import { createSession } from "../app/modules/english/session.ts";
import { addAttempt, historyLimit, recommend } from "../app/modules/english/coach.ts";
import { getTodayDateOnly } from "../app/lib/tasks.ts";
import assert from "node:assert/strict";
import { destinationArea } from "../app/lib/access.ts";
import { modules, resolveWorkspaceView, workspaceHref } from "../app/lib/module-navigation.ts";
import { lessons } from "../app/modules/english/course.ts";
import { teachingFocus, unitFor } from "../app/modules/english/units.ts";
import { blocks, checkpointKeys, courseProgress, levelsCEFR } from "../app/modules/english/syllabus.ts";
import { vocabulary } from "../app/modules/english/vocabulary.ts";
import { topics, matchesSentence, grammarKeys } from "../app/modules/english/grammar.ts";
import { examReport, papers, validExam } from "../app/modules/english/exam.ts";
import { cards, dueCards, introduce, recall, validSchedule } from "../app/modules/english/review.ts";
import { sceneFor } from "../app/modules/english/scenes.ts";
import { changeCorrection, liveCaptions, transcript } from "../app/modules/english/live.ts";
import { personalCards, skillProfile, focusNotes } from "../app/modules/english/memory.ts";
import { defaultCorrection } from "../app/modules/english/correction.ts";
import { correct, nextLesson, readProgress, retry, storageKey } from "../app/modules/english/progress.ts";

const entry = modules.find(item => item.id === "ingles");
assert.equal(destinationArea(entry.id), "workspace");
assert.equal(resolveWorkspaceView(entry.views), "english");
assert.equal(workspaceHref("english"), "/ingles");
assert.equal(new Set(lessons.map(item => item.id)).size, lessons.length);
for (const lesson of lessons) {
  assert.ok(lesson.title && lesson.speaker && lesson.turns.length);
  const unit = unitFor(lesson);
  assert.ok(vocabulary[lesson.id].length);
  for (const group of vocabulary[lesson.id]) {
    assert.ok(group.topic && group.tip && group.words.length);
    for (const [en,es] of group.words) assert.ok(en.trim() && es.trim());
  }
  assert.ok(unit.setting && unit.challenge && unit.grammar.pattern && unit.grammar.pitfall && unit.usage.context);
  assert.equal(unit.dialogue.length, 4);
  for (const [en,es] of [...unit.dialogue,...unit.grammar.examples,unit.usage.phrase,unit.usage.casual]) {
    assert.ok(en.trim() && es.trim());
  }
  for (const {question,options,answer,why} of [unit.grammar.check,unit.usage.check]) {
    assert.ok(question && why && options.includes(answer));
    assert.equal(new Set(options).size,3);
  }
  assert.equal(teachingFocus(lesson).regla,unit.grammar.rule);
  for (const turn of lesson.turns) {
    assert.ok(turn.prompt && turn.translation && turn.answer && turn.meaning && turn.note);
    assert.equal(correct(turn, ""), false);
    if ("gap" in turn) {
      assert.equal(turn.answer.split(turn.gap).length, 2, turn.answer);
      assert.equal(correct(turn, " " + turn.gap.toUpperCase() + " "), true);
      assert.equal(correct(turn, turn.gap + "x"), false);
    } else {
      assert.equal(new Set(turn.options).size, 3);
      assert.deepEqual(turn.options.filter(value => correct(turn, value)), [turn.answer]);
    }
  }
}

const initial = readProgress(null);
const studied = ["hello-grammar","hello-usage"];
for (const paper of papers) {
  assert.equal(paper.questions.length,12);
  assert.equal(new Set(paper.questions.map(q=>q.lesson)).size,12);
  for(const [i,q] of paper.questions.entries()) {
    assert.ok(lessons.some(item=>item.id===q.lesson));
    assert.ok(q.options[q.correct] && q.explanation && q.prompt);
    assert.equal(new Set(q.options).size,3);
    if(i<8) assert.ok(q.source);
  }
}
const perfect = { at:Date.now(), paper:0, answers:papers[0].questions.map(q=>q.correct),
  writing:[true,true,true,true], speaking:[true,true,true,true], tips:["Bien.","Claro."] };
assert.ok(validExam(perfect));
assert.equal(examReport(perfect).total,100);
assert.equal(examReport(perfect).review.length,0);
const weak = {...perfect,speaking:[true,false,false,false]};
assert.equal(examReport(weak).total,85);
assert.equal(examReport(weak).passed,false);
const half = [true,true,false,false];
const borderline = {...perfect,answers:perfect.answers.map((n,i)=>i<2?(n+1)%3:n),writing:half,speaking:half};
assert.equal(examReport(borderline).total,70);
assert.equal(examReport(borderline).passed,true);
assert.equal(examReport({...borderline,answers:borderline.answers.map((n,i)=>i===4?(n+1)%3:n)}).passed,false);
assert.deepEqual(readProgress(JSON.stringify({exam:perfect})).exam,perfect);
assert.equal(readProgress(JSON.stringify({exam:{...perfect,raw:"sensitive"}})).exam,undefined);
assert.deepEqual(levelsCEFR.map(([code]) => code), ["A1","A2","B1","B2","C1","C2"]);
assert.equal(lessons.length,30);
assert.equal(new Set(lessons.map(lesson => unitFor(lesson).grammar.check.question)).size,30);
assert.equal(cards.length,120);
assert.equal(blocks.length,10);
assert.ok(blocks.every(block => block.lessons.length === 3));
assert.equal(topics.length,17);
assert.equal(new Set(grammarKeys).size,51);
for (const topic of topics) {
  assert.ok(lessons.some(item => item.id === topic.lesson));
  assert.ok(topic.rule && topic.pattern && topic.pitfall && topic.examples.length === 3);
  const [question, choices, answer, why] = topic.choice;
  assert.ok(question && choices.includes(answer) && why && new Set(choices).size === 3);
  assert.ok(topic.order[0] && topic.order[1].length >= 3);
  assert.ok(topic.write[0] && matchesSentence(topic.write[1][0].toUpperCase(), topic.write[1]));
  assert.equal(matchesSentence("",topic.write[1]),false);
}
assert.ok(matchesSentence("  He  isn't from SPAIN ",topics[0].write[1]));
assert.equal(matchesSentence("He's from Spain",topics[0].write[1]),false);
const legacy = readProgress(JSON.stringify({ selected:"coffee",studied,results:{coffee:[true,null,false,true]} }));
assert.equal(legacy.selected,"coffee");
assert.deepEqual(legacy.results.coffee,[true,null,false,true]);
assert.deepEqual(legacy.results.family,[null,null,null,null]);
assert.deepEqual(courseProgress(legacy).next,{id:"hello",activity:"listening"});
const course = structuredClone(initial);
course.studied = [];
for (const [index, block] of blocks.entries()) {
  assert.equal(courseProgress(course).completed,index);
  assert.ok(block.reading.options.includes(block.reading.answer));
  assert.ok(block.text && block.writing && block.example && block.speaking);
  for (const id of block.lessons) {
    assert.deepEqual(courseProgress(course).next,{id,activity:"lesson"});
    course.studied.push(id+"-grammar",id+"-usage");
    assert.deepEqual(courseProgress(course).next,{id,activity:"listening"});
    course.results[id].fill(true);
  }
  assert.equal(courseProgress(course).next.activity,"checkpoint");
  course.studied.push(...checkpointKeys(block.id));
}
assert.equal(courseProgress(course).completed,10);
assert.equal(courseProgress(course).theory,60);
assert.equal(courseProgress(course).next,undefined);
assert.deepEqual(readProgress(JSON.stringify(course)),course);
const full = {...course,attempts:Array.from({length:16},()=>({id:crypto.randomUUID(),lesson:"directions",turn:2,result:"intonation"})),
  reviews:Object.fromEntries(cards.map(card=>[card.key,{due:"2027-01-01",step:5}]))};
full.studied = [...course.studied,...grammarKeys];
full.exam = {...perfect,tips:["á".repeat(200),"í".repeat(200)]};
assert.equal(courseProgress(full).theory,60);
assert.deepEqual(readProgress(JSON.stringify(full)).studied,full.studied);
assert.equal(readProgress(JSON.stringify({studied:["book:be:invalid"]})).studied,undefined);
assert.deepEqual(readProgress(JSON.stringify({studied})).studied,studied);
for (const invalid of [["hello"],["hello-usage","hello-usage"],["unknown-grammar"],"hello-usage",{}]) {
  assert.equal(readProgress(JSON.stringify({studied:invalid})).studied,undefined);
}
let spoken = 0;
const captions = {};
const append = liveCaptions((who, text) => { captions[who] = text; }, () => spoken++);
append("student","Hello",20,100);
append("teacher","Nice",200,300);
append("student","!",100,150);
append("teacher"," to meet you.",300,900);
assert.deepEqual(captions,{student:"Hello!",teacher:"Nice to meet you."});
assert.equal(spoken,1);
append("student","Thanks",2500,2800);
assert.equal(spoken,2);
assert.equal(captions.student,"Thanks");
for (const { lesson, index } of cards) {
  const scene = sceneFor(lesson,index);
  assert.ok(scene.task && scene.translation && scene.prompt !== lesson.turns[index].prompt);
}
assert.equal(dueCards(initial,"2026-12-31").length,0);
let practice = introduce(initial,0,true,"2026-12-31");
assert.equal(practice.reviews["hello-0"].due,"2027-01-01");
practice = introduce(practice,1,false,"2026-12-31");
assert.equal(dueCards(practice,"2027-01-01")[0].index,1);
practice = recall(practice,"hello-1","2026-12-31",true);
assert.equal(practice.reviews["hello-1"].due,"2027-01-03");
assert.equal(recall(practice,"hello-1","2026-12-31",true),practice);
practice = recall(practice,"hello-1","2027-01-03",true);
assert.equal(practice.reviews["hello-1"].due,"2027-01-10");
practice = recall(practice,"hello-1","2027-01-10",false);
assert.equal(practice.reviews["hello-1"].due,"2027-01-11");
assert.equal(validSchedule({"hello-0":{due:"2026-02-31",step:1}}),false);
assert.deepEqual(readProgress(JSON.stringify(practice)),practice);
assert.notEqual(storageKey("a"), storageKey("b"));
assert.deepEqual(readProgress("malformed"), initial);
assert.deepEqual(readProgress('{"selected":"old","results":{"hello":[1,"yes",{}]}}'), initial);
assert.equal(nextLesson(initial), lessons[1]);
const progress = readProgress(JSON.stringify(initial));
progress.results.hello = [false, true, true, false];
assert.deepEqual(readProgress(JSON.stringify(progress)), progress);
assert.deepEqual(retry(progress.results.hello, true), [null, true, true, null]);
assert.deepEqual(retry(progress.results.hello, false), [null, null, null, null]);
for (const results of Object.values(progress.results)) results.fill(true);
assert.equal(nextLesson(progress), undefined);
progress.results.hello[0] = false;
progress.selected = lessons.at(-1).id;
assert.equal(nextLesson(progress), lessons[0]);
console.log("Inglés · navegación, diálogos, corrección, progreso y repaso verificados.");

assert.equal(goal, 900);
assert.equal(clock(goal), "15:00");
assert.deepEqual(stages.map(stage => stage.end), [120,300,720,840,900]);
assert.deepEqual([0,119,120,299,300,719,720,839,840,899,900].map(stageAt), [0,0,1,1,2,2,3,3,4,4,5]);
assert.equal(phase(300),"Conversación · quedan 07:00");
assert.equal(phase(goal),"Meta cumplida");
assert.deepEqual([0, 120, 300, 720, 840, 874, 875, 899].map(voicePhase),[0,1,2,3,4,4,5,5]);
const cues = [];
const tickVoice = voiceTimeline(0, async text => { cues.push(text); return true; }, () => assert.fail("unexpected disconnect"));
for (let t = 0; t <= goal; t++) { tickVoice(t); tickVoice(t); }
assert.deepEqual(cues, [120,300,720,840,875].map(voiceCue));
assert.match(cues[4],/Despedite/);
let failedCue = false;
const resumeVoice = voiceTimeline(430, async () => false, () => { failedCue = true; });
resumeVoice(719);
assert.equal(failedCue,false);
resumeVoice(720);
await Promise.resolve();
assert.equal(failedCue,true);
const date = getTodayDateOnly();
const base = newDay(date);
const local = { ...structuredClone(base), revision: crypto.randomUUID(), active_seconds: 30, voice_turns: 1 };
const remote = { ...structuredClone(base), revision: crypto.randomUUID(), active_seconds: 890 };
local.progress.results.hello[0] = true;
remote.progress.results.coffee[0] = false;
const merged = reconcile(base, local, remote);
assert.deepEqual(reconcile(base,{...local,progress:{...local.progress,exam:perfect}},
  {...remote,progress:{...remote.progress,exam:{...weak,at:perfect.at-1}}}).progress.exam,perfect);
assert.deepEqual(reconcile(base,
  {...local,progress:{...local.progress,studied:["hello-usage"]}},
  {...remote,progress:{...remote.progress,studied:["hello-grammar"]}}).progress.studied,studied);
assert.equal(merged.active_seconds, goal);
assert.equal(merged.voice_turns, 1);
assert.equal(merged.progress.results.hello[0], true);
assert.equal(merged.progress.results.coffee[0], false);
assert.equal(reconcile(base, local, local), local);
const one = introduce(initial,0,false,date);
const two = introduce(initial,1,true,date);
assert.deepEqual(reconcile(base,{...local,progress:one},{...remote,progress:two}).progress.reviews,
  {...one.reviews,...two.reviews});
assert.equal(recommend(initial).level, 0);
let student = structuredClone(initial);
student.results.hello.fill(true);
assert.equal(recommend(student).level, 1);
student.results.coffee.fill(true);
student.results.directions.fill(true);
for (let i = 0; i < 3; i++) student = addAttempt(student, i, "clear");
assert.equal(recommend(student).level, 2);
assert.equal(recommend(student).suggested, 3);
for (let i = 0; i < 3; i++) student = addAttempt(student, 2, "stress");
assert.equal(recommend(student).level, 0);
assert.equal(recommend(student).suggested, 2);
assert.equal(recommend(student).drill.title, "Acento de las palabras");
for (let i = 0; i < 20; i++) student = addAttempt(student, -1, "clear");
assert.equal(student.attempts.length, historyLimit);
assert.equal(recommend(student).drill, null);
assert.equal(recommend(student).level, 2);
assert.ok(JSON.stringify(student).length < 8192);
assert.deepEqual(readProgress(JSON.stringify(student)), student);
const concurrent = { ...remote, progress: addAttempt(remote.progress, 1, "right") };
const recorded = { ...local, progress: addAttempt(local.progress, 0, "sound") };
assert.equal(reconcile(base, recorded, concurrent).progress.attempts.length, 2);
assert.equal(reconcile(base, recorded, { ...concurrent, progress: recorded.progress }).progress.attempts.length, 1);

let user = null;
let record;
let writes = 0;
let savedCall;
let daily;
let generated = 0;
let callWrites = 0;
mock.module("../app/lib/auth.ts", { namedExports: { getAuthenticatedUser: async () => user } });
mock.module("../app/lib/pocketbase-server.ts", { namedExports: {
  pocketBaseRequest: async (path, options) => {
    if (path.includes("english_daily_plans")) {
      if (options) {
        assert.equal(options.method, "POST");
        assert.equal(options.body.owner, user.id);
        daily = options.body;
        return daily;
      }
      const filter = new URL(path, "https://pb.test").searchParams.get("filter");
      assert.ok(filter.startsWith('owner = "' + user.id + '" && practice_date = '));
      return { items: daily && daily.owner === user.id && filter.includes(daily.practice_date) ? [daily] : [] };
    }
    if (path.includes("english_live_calls")) {
      if (!options) {
        const filter = new URL(path, "https://pb.test").searchParams.get("filter");
        assert.ok(filter.startsWith('owner = "' + user.id + '"'));
        const match = savedCall && savedCall.owner === user.id &&
          (!filter.includes("call_key") || filter.includes(savedCall.call_key));
        return { items: match ? [structuredClone(savedCall)] : [] };
      }
      assert.equal(options.method, savedCall ? "PATCH" : "POST");
      assert.equal("lines" in options.body, false);
      assert.equal("quote" in options.body.summary.notes[0], false);
      callWrites++;
      savedCall = { id: "callId", ...savedCall, ...options.body };
      return savedCall;
    }
    if (!options) {
      const filter = new URL(path, "https://pb.test").searchParams.get("filter");
      assert.ok(filter.startsWith('owner = "owner" && practice_date '));
      return { items: record ? [record] : [] };
    }
    assert.equal(options.body.owner, "owner");
    assert.equal(options.method, record ? "PATCH" : "POST");
    assert.equal("student" in options.body, false);
    writes++;
    record = { id: "abc", ...options.body };
    return record;
  },
} });
const { GET, PUT, POST, PATCH } = await import("../app/api/english/route.ts");
const { packProgress, unpackProgress } = await import("../app/modules/english/store.ts");
assert.ok(Buffer.byteLength(JSON.stringify(full)) > 8192);
assert.ok(Buffer.byteLength(JSON.stringify(packProgress(full))) < 8192);
assert.deepEqual(unpackProgress(packProgress(full)),full);
assert.deepEqual(unpackProgress(legacy),legacy);
const url = "https://app.test/api/english?date=" + date;
const write = (data, owner = "owner") => PUT(new Request(url, {
  method: "PUT", headers: { "X-Workspace-Owner": owner }, body: JSON.stringify(data),
}));
const draft = { ...local, previous: "" };
for (const route of [GET, PUT, POST, PATCH]) assert.equal((await route(new Request(url))).status, 401);
user = { id: "owner", policy: { areas: [] } };
for (const route of [GET, PUT, POST, PATCH]) assert.equal((await route(new Request(url))).status, 403);
user.policy.areas.push("workspace");
assert.equal((await write(draft, "another")).status, 403);
assert.equal((await write({ ...draft, owner: "another" })).status, 400);
assert.equal((await write({ ...draft, active_seconds: 901 })).status, 400);
assert.equal((await write({ ...draft, practice_date: "2026-02-30" })).status, 400);
assert.equal((await write({ ...draft, progress: { selected: "hello", results: {} } })).status, 400);
assert.equal((await write({...draft,progress:{...initial,exam:{...perfect,answers:[42]}}})).status,400);
const attempt = student.attempts[0];
for (const attempts of [[{ ...attempt, text: "private" }], [{ ...attempt, result: "uncertain" }],
  [{ ...attempt, turn: 20 }], [attempt, attempt], [null], [...student.attempts, attempt]]) {
  assert.equal((await write({ ...draft, progress: { ...initial, attempts } })).status, 400);
}
assert.equal(writes, 0);
assert.equal((await write(draft)).status, 200);
assert.equal((await write(draft)).status, 200);
assert.equal(writes, 1);
assert.equal((await write({ ...draft, revision: crypto.randomUUID() })).status, 409);
assert.equal((await write({ ...draft, previous: draft.revision, revision: crypto.randomUUID(), active_seconds: 35 })).status, 200);
assert.equal(writes, 2);
assert.equal((await (await GET(new Request(url))).json()).day.active_seconds, 35);
assert.deepEqual(await (await GET(new Request(url + "&summary=1"))).json(), { started: true, seconds: 35, due: 1 });

process.env.OPENAI_API_KEY = "test-only";
const ai = { english: "Hello! Where are you from?", spanish: "¡Hola! ¿De dónde sos?", tip: "Muy bien." };
let requests = 0;
let failAudio = false;
let audibleExam = true;
const liveInstructions = [];
let opening;
const assessment = { outcome: "sound", feedback: "Probá de nuevo.", phrase: "Hi" };
globalThis.fetch = async (endpoint, options) => {
  requests++;
  if (endpoint.endsWith("/transcriptions")) {
    assert.equal(options.body.get("file").type, "audio/webm");
    assert.match(options.body.get("prompt"), /Maya/);
    return Response.json({ text: "Hi!" });
  }
  const body = JSON.parse(options.body);
  if (endpoint.endsWith("/live/sessions")) {
    opening = body.session.input;
    assert.match(body.session.instructions,/\bA1\b/);
    assert.equal(body.session.store, false);
    assert.equal(body.transport.type,"webrtc");
    assert.match(body.session.instructions,/panadería|plan de prueba/);
    assert.equal(body.session.model,"gpt-live-1.2");
    liveInstructions.push(body.session.instructions);
    return Response.json({ transport: {sdp:"sample-answer"},session:{id:"private"} });
  }
  assert.ok(endpoint.endsWith("/responses"));
  assert.equal(body.store, false);
  if (body.text.format.name === "daily_english") {
    assert.equal(JSON.parse(body.input).nivel,"A1");
    generated++;
    assert.match(body.input, /I'd like a coffee/);
    return Response.json({ output_text: JSON.stringify({
      goal:"plan de prueba", warmup:"Escuchá.", speaking:"Repetí.", review:"Recordá.",
      extra:{ answer:"With milk, please.", meaning:"Con leche, por favor.", note:"Uní las palabras." },
      scene:{ task:"Pedí un café con leche", prompt:"What would you like?", translation:"¿Qué querés tomar?" },
      quiz:{ prompt:"¿Cómo pedís leche?", right:"Milk, please.", wrong:["Water","Tea"], tip:"Usá please." },
    }) });
  }
  if (body.text.format.name === "live_recap") {
    const note = {
      original: "I want coffee", target: "I'd like a coffee", tip: "Usá una forma más amable.",
      skill: "vocabulary", quote: "Probá con I'd like a coffee", meaning: "Quisiera un café.",
      scene: { task: "Pedí algo.", prompt: "What can I get you?", translation: "¿Qué te traigo?" },
    };
    return Response.json({output_text: JSON.stringify({
      ...(body.text.format.schema.properties.observations && { observations: [
        {stage:0,student:"I want coffee",teacher:"Probá con",passed:false},
        {stage:4,student:"I want coffee",teacher:"Probá con",passed:true},
        {stage:2,student:"invented",teacher:"Probá con",passed:true},
      ] }),
      strength: "Lograste pedir un café.", next: "Practicá el pedido.",
      positives: [{skill:"intonation", quote:"Perfecta entonación"}],
      notes: [note, note, {...note, skill:"grammar", original:"never said"},
        {...note, skill:"pronunciation", quote:"invented"}],
    })});
  }
  if (body.text.format.name === "english_a1_exam") {
    assert.equal(body.input[0].content[1].type,"input_audio");
    assert.match(body.input[0].content[0].text,/Meet at six/);
    return Response.json({output_text:JSON.stringify({
      audible:audibleExam,
      writing:{when:true,place:true,confirmation:false,understandable:true,tip:"Preguntá si puede."},
      speaking:{introduction:true,routine:false,question:true,intelligible:true,tip:"Incluí la hora."},
    })});
  }
  if (body.text.format.name === "pronunciation") {
    if (failAudio) return Response.json({}, { status: 503 });
    const prompt = body.input[0].content[0];
    const audio = body.input[0].content.at(-1);
    if(body.input[0].content.length>2) assert.equal(body.input[0].content[2].audio_url,"data:audio/webm;base64,cHJpb3I=");
    assert.equal(audio.type, "input_audio");
    assert.equal(audio.audio_url, "data:audio/webm;base64,dGVzdA==");
    assert.ok(prompt.text.includes(lessons[0].turns[0].answer) || prompt.text.includes("libre"));
    return Response.json({ output_text: JSON.stringify(assessment) });
  }
  assert.match(body.instructions,/\bA1\b/);
  assert.doesNotMatch(body.instructions,/\b(A2|B1)\b/);
  assert.equal(body.input.at(-1).content, "Hi!");
  assert.equal(body.input[0].role, "assistant");
  assert.ok(!JSON.stringify(body).includes("owner"));
  return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(ai) }] }] });
};
const form = new FormData();
form.set("lesson", "hello");
form.set("history", "[]");
const chat = () => POST(new Request(url, { method: "POST", headers: { "X-Workspace-Owner": "owner" }, body: form }));
form.set("audio", new File(["test"], "bad.txt", { type: "text/plain" }));
assert.equal((await chat()).status, 400);
assert.equal(requests, 0);
form.set("audio", new File(["test"], "input.webm", { type: "audio/webm" }));
assert.deepEqual(await (await chat()).json(), { ...ai, student: "Hi!" });
assert.equal(requests, 2);
form.set("turn","0");
assert.deepEqual(await (await chat()).json(), { assessment });
assert.equal(requests, 3);
form.set("previous", new File(["prior"], "input.webm", { type: "audio/webm" }));
assert.deepEqual(await (await chat()).json(), {assessment});
form.delete("previous");
form.set("turn","99");
assert.equal((await chat()).status, 400);
form.delete("turn");
form.set("evaluate","true");
form.set("level","2");
assert.deepEqual(await (await chat()).json(), { ...ai, student: "Hi!", assessment });
failAudio = true;
const fallback = await (await chat()).json();
assert.equal(fallback.assessment.outcome, "uncertain");
assert.equal(fallback.english, ai.english);
form.delete("audio");
form.set("text","Hi!");
assert.equal((await chat()).status, 400);
form.delete("evaluate");
assert.deepEqual(await (await chat()).json(), { ...ai, student: "Hi!" });
form.set("level","3");
assert.equal((await chat()).status, 400);
const live = data => POST(new Request(url, { method: "POST", headers: { "X-Workspace-Owner":"owner","Content-Type":"application/json" }, body: JSON.stringify(data) }));
const submitExam = (answers,owner="owner",type="audio/webm") => {
  const exam = new FormData();
  exam.set("answers",JSON.stringify(answers));
  exam.set("paper","0");
  exam.set("message","Meet at six.");
  exam.set("audio",new File(["spoken"],"test",{type}));
  return POST(new Request(url+"&exam=1",{method:"POST",headers:{"X-Workspace-Owner":owner},body:exam}));
};
assert.equal((await submitExam(perfect.answers,"other")).status,403);
assert.equal((await submitExam([])).status,400);
assert.equal((await submitExam(perfect.answers,"owner","text/plain")).status,400);
audibleExam = false;
assert.equal((await submitExam(perfect.answers)).status,422);
audibleExam = true;
const graded = await (await submitExam(perfect.answers)).json();
assert.ok(validExam(graded));
assert.equal(examReport(graded).total,90);
assert.ok(!JSON.stringify(graded).includes("Meet at six"));
const offer = {lesson:"coffee",level:1,scene:0,sdp:"v=0\r\nm=audio 9\r\nm=application 9\r\n"};
assert.equal((await live({...offer,scene:50})).status,400);
assert.equal((await live({...offer,sdp:offer.sdp+"m=video 9"})).status,400);
assert.equal((await live({...offer,instructions:"override"})).status,400);
for (const correction of ["override", 1, null, {}, ""]) {
  assert.equal((await live({...offer, correction})).status, 400);
}
assert.equal(liveInstructions.length, 0);
assert.equal(defaultCorrection, "balanced");
assert.deepEqual(await (await live(offer)).json(),{sdp:"sample-answer"});
assert.match(liveInstructions[0], /Equilibrada.*Evitá corregir en turnos consecutivos/);
for (const [correction, expected] of [
  ["gentle", /Suave.*solo si algo impide entender/],
  ["balanced", /Equilibrada.*pronunciación, entonación o gramática/],
  ["intensive", /Intensiva.*Pedí repetir un fragmento/],
]) {
  assert.equal((await live({ ...offer, correction })).status, 200);
  assert.match(liveInstructions.at(-1), expected);
  assert.match(liveInstructions.at(-1), /No corrijas el acento regional/);
  const events = new EventTarget();
  events.readyState = "open";
  let update;
  events.send = message => { update = JSON.parse(message); };
  const controller = new AbortController();
  const result = changeCorrection(events, controller.signal, correction);
  assert.equal(update.type, "session.instructions.append");
  assert.match(update.content, expected);
  assert.ok(liveInstructions.at(-1).includes(update.content));
  const respond = (type, id = update.event_id) => events.dispatchEvent(new MessageEvent("message", {
    data: JSON.stringify({ type, client_event_id: id }),
  }));
  respond("error", "unrelated");
  respond("session.instructions.appended");
  assert.equal(await result, true);
  const rejected = changeCorrection(events, controller.signal, correction);
  respond("error");
  assert.equal(await rejected, false);
  const interrupted = changeCorrection(events, controller.signal, correction);
  controller.abort();
  assert.equal(await interrupted, false);
}
assert.equal(liveInstructions[0], liveInstructions[2]);
assert.equal(writes, 2);

const dialogue = transcript();
dialogue.append("student", "I want ", 100, 320);
dialogue.append("teacher", "Probá con ", 300, 500);
dialogue.append("student", "coffee", 320, 520);
dialogue.append("teacher", "I'd like a coffee", 500, 1500);
dialogue.append("student", "Thank you", 2600, 3200);
const logData = { call_key: crypto.randomUUID(), lesson:"coffee", practice_date:date, lines:dialogue.read() };
assert.equal(logData.lines[0].text,"I want coffee");
assert.equal(logData.lines[1].text,"Probá con I'd like a coffee");
assert.equal(logData.lines[2].text,"Thank you");
const callsUrl = url + "&calls=1";
const logRequest = (data, method = "POST") => new Request(callsUrl, {
  method, headers: { "Content-Type":"application/json", "X-Workspace-Owner":user.id }, body:JSON.stringify(data),
});
assert.equal((await POST(logRequest({...logData, owner:"another"}))).status,400);
assert.equal((await POST(logRequest({...logData, lines:[]}))).status,400);
const [firstCall, retryCall] = await Promise.all([POST(logRequest(logData)), POST(logRequest(logData))]);
assert.equal(firstCall.status,200);
assert.equal(retryCall.status,200);
assert.equal(callWrites,1);
const [entryCall] = await (await GET(new Request(callsUrl))).json();
assert.equal(entryCall.summary.notes.length,1);
assert.deepEqual(entryCall.summary.positives,[]);
assert.equal(personalCards([entryCall],date).length,1);
assert.equal((await (await GET(new Request(url+"&summary=1"))).json()).due,2);
assert.equal(focusNotes([entryCall])[0].target,"I'd like a coffee");
assert.equal(skillProfile([entryCall]).length,5);
assert.equal((await live(offer)).status,200);
assert.match(liveInstructions.at(-1),/I'd like a coffee/);
assert.doesNotMatch(liveInstructions.at(-1),/I want coffee/);
const selection = {call_key:logData.call_key,index:0};
const prepare = data => POST(new Request(url + "&plan=1", { method:"POST",
  headers: {"Content-Type":"application/json","X-Workspace-Owner":"owner"}, body:JSON.stringify(data) }));
assert.equal((await prepare({date, owner:"other"})).status,400);
assert.equal((await prepare({date:"2020-02-30"})).status,400);
assert.equal(dailyBase(date,initial,[]).lesson,"hello");
const failedDay = structuredClone(initial);
failedDay.results.shop[2] = false;
assert.equal(dailyBase(date,failedDay,[]).lesson,"shop");
assert.equal(dailyBase(date,failedDay,[]).listen[0],2);
const plans = await Promise.all([prepare({date}), prepare({date})]);
assert.equal(generated,1);
const guided = await plans[0].json();
assert.deepEqual(await plans[1].json(),guided);
assert.equal(guided.ai,true);
assert.equal(guided.lesson,"coffee");
assert.equal(guided.phrases[0].answer,"I'd like a coffee");
const repeatPhrase = structuredClone(entryCall);
repeatPhrase.summary.notes[0].target = "I'd like a coffee, please.";
assert.notEqual(dailyBase(date,initial,[repeatPhrase]).phrases[1].answer,"I’d like a coffee, please.");
assert.equal(guided.phrases[2].answer,"With milk, please.");
assert.equal((await live({...offer,planDate:date})).status,400);
assert.equal((await live({...offer,scene:undefined,planDate:date})).status,200);
assert.match(liveInstructions.at(-1), /With milk, please/);
assert.equal(opening,undefined);
assert.equal((await live({...offer,handsFreeAt:0})).status,400);
for (const handsFreeAt of [-1, 900, 0.5, "0"]) {
  assert.equal((await live({...offer,scene:undefined,planDate:date,handsFreeAt})).status,400);
}
for (const handsFreeAt of [0,122,420,730,850,890]) {
  assert.equal((await live({...offer,scene:undefined,planDate:date,handsFreeAt})).status,200);
  assert.equal(opening[0].role,"developer");
  assert.ok(opening[0].content[0].text.startsWith(voiceCue(handsFreeAt)));
  const [es,en] = spokenPrompt(handsFreeAt, lessons.find(item=>item.id===guided.lesson), guided);
  if (handsFreeAt < 875) assert.ok(opening[0].content[0].text.includes(JSON.stringify([es,en].join(" ").trim())));
  if (handsFreeAt >= 720) assert.equal(en,"");
  assert.match(liveInstructions.at(-1),/sin pantalla/);
  assert.ok(liveInstructions.at(-1).includes(unitFor(lessons.find(item => item.id === guided.lesson)).grammar.title));
  assert.match(liveInstructions.at(-1),/más despacio/);
}
const { summarize } = await import("../app/modules/english/tutor.ts");
const oralLog = await summarize(user.id, {...logData,lines:logData.lines.map(line=>({...line,stage:0}))});
assert.deepEqual(oralLog.spokenResults,[{stage:0,passed:false}]);
assert.equal((await POST(logRequest({...logData, lines:[{speaker:"student",text:"Test",stage:5}]}))).status,400);
const guidedData = {date,listening:[true,false],phrase:2,oral:2,clear:1,quiz:false};
assert.deepEqual(readProgress(JSON.stringify({...initial,guided:guidedData})).guided,guidedData);
assert.equal(readProgress(JSON.stringify({...initial,guided:{...guidedData,clear:4}})).guided,undefined);
const rating = {...selection,date,remembered:true};
user.id="other";
assert.equal((await prepare({date})).status,403);
assert.deepEqual(await (await GET(new Request(callsUrl))).json(),[]);
assert.equal((await PATCH(logRequest(rating,"PATCH"))).status,404);
user.id="owner";
assert.equal((await PATCH(logRequest(rating,"PATCH"))).status,200);
assert.equal((await PATCH(logRequest(rating,"PATCH"))).status,200);
assert.equal(callWrites,2);
assert.equal(savedCall.summary.notes[0].step,2);
assert.equal(personalCards([savedCall],date).length,0);
assert.equal(personalCards([savedCall],savedCall.next_due).length,1);
assert.equal(focusNotes([savedCall]).length,0);
assert.equal(recommend(student,[entryCall,entryCall]).level,1);
assert.equal(recommend(student,[savedCall,savedCall]).level,2);
const improved = {summary:{notes:[],positives:["intonation","grammar"]}};
assert.equal(recommend(initial,[improved,improved]).level,1);
assert.equal(recommend(initial,[improved]).level,0);

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null, setItem: (key,value) => storage.set(key,value), removeItem: key => storage.delete(key),
};
globalThis.document = new EventTarget();
globalThis.window = Object.assign(new EventTarget(), { setInterval, clearInterval });
let now = 0;
mock.method(performance, "now", () => now);
let offline = false;
globalThis.fetch = async (path, options) => {
  const req = new Request(new URL(path, url), options);
  if (req.method === "GET") return GET(req);
  const response = await PUT(req);
  if (offline) throw new Error("lost acknowledgement");
  return response;
};
const settled = () => new Promise(resolve => setImmediate(resolve));
const session = createSession("owner", date);
const disconnect = session.connect();
await settled();
assert.equal(session.snapshot().ready, true);
session.save({...session.snapshot().day.progress,studied,exam:graded});
await settled();
assert.deepEqual(record.progress.studied,studied);
session.spoken({ ...assessment, outcome: "uncertain" }, 0);
assert.equal(session.snapshot().day.progress.attempts.length, 0);
assert.equal(session.snapshot().day.voice_turns, 1);
session.start();
now = 2350;
document.hidden = true;
document.dispatchEvent(new Event("visibilitychange"));
await settled();
assert.equal(session.snapshot().running, false);
assert.equal(record.active_seconds, 37);
document.hidden = false;
offline = true;
session.spoken(assessment);
await settled();
assert.equal(session.snapshot().pending, true);
assert.ok(session.snapshot().error);
disconnect();
offline = false;
const reload = createSession("owner", date);
const leave = reload.connect();
await settled();
assert.equal(reload.snapshot().day.voice_turns, 2);
assert.deepEqual(reload.snapshot().day.progress.studied,studied);
assert.deepEqual(reload.snapshot().day.progress.exam,graded);
assert.equal(reload.snapshot().day.progress.attempts[0].result, "sound");
assert.ok(!JSON.stringify(record).includes(assessment.feedback));
assert.equal(reload.snapshot().pending, false);
reload.guide(false);
reload.start();
now += 303000;
reload.pause();
await settled();
assert.equal(record.active_seconds,340);
assert.equal(stageAt(record.active_seconds),2);
reload.guide(true);
for (const stage of stages.slice(2)) {
  reload.start();
  now += 950000;
  reload.pause();
  await settled();
  assert.equal(record.active_seconds,stage.end);
  assert.equal(reload.snapshot().running,false);
}
assert.equal(record.active_seconds, goal);
leave();
record = undefined;
storage.set(storageKey("owner"), JSON.stringify(progress));
const first = createSession("owner", date);
const end = first.connect();
await settled();
assert.deepEqual(record.progress, progress);
assert.equal(record.active_seconds, 0);
assert.equal(first.snapshot().pending, false);
end();
const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
record.active_seconds = 80;
record.voice_turns = 5;
const fresh = await (await GET(new Request("https://app.test/api/english?date=" + getTodayDateOnly(tomorrow)))).json();
assert.equal(fresh.day.active_seconds, 0);
assert.equal(fresh.day.voice_turns, 0);
assert.deepEqual(fresh.day.progress, progress);
assert.equal(fresh.history[0].active_seconds, 80);
record = undefined;
assert.equal((await write({...draft,progress:{...full,studied:["book:be:fake"]}})).status,400);
assert.equal((await write({...draft,progress:full})).status,200);
assert.ok(record.progress.deflateV1);
const resumed = await (await GET(new Request("https://app.test/api/english?date=" + getTodayDateOnly(tomorrow)))).json();
assert.deepEqual(resumed.day.progress,full);
mock.restoreAll();
console.log("Inglés · permisos, API de voz, sincronización, pausa, reintentos y meta diaria verificados.");
