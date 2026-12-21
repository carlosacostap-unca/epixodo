import assert from "node:assert/strict";
import { mock } from "node:test";
import { lessons } from "../app/modules/bass/course.ts";
import { pitch } from "../app/modules/bass/practice.ts";
import { manualReason, sequence } from "../app/modules/bass/sequence.ts";
import { attacks, calibrateTiming, evaluate, plan, metrics, validReport, liveReview, nextDrill } from "../app/modules/bass/evaluation.ts";
import { createTracker } from "../app/modules/bass/tracker.ts";

const section = (lesson, bpm=60, first=0, last=lesson.bars.length-1) =>
  plan(sequence(lesson,{first,last}), 10, bpm);

// Observation times, onset and pitch availability are deliberately different.
function trace(events, hits, offset=0) {
  const frames=[];
  const end=events.at(-1).time+events.at(-1).duration;
  for(let i=-30;i<(end-events[0].time+.6)*50;i++) {
    const time=events[0].time+i/50;
    const hit=hits.findLast(h=>time>=h.time-1e-7 && time<h.time+h.length-1e-7);
    const at=time+offset;
    if(!hit) frames.push({status:"silent",time:at,at});
    else if(time-hit.time<.115 || !hit.hz) frames.push({status:"unstable",time:at,at,onset:hit.time+offset});
    else frames.push({status:"note",time:at-.04,at,onset:hit.time+offset,hz:hit.hz,confidence:.98,midi:28,centered:true});
  }
  return frames;
}
const ideal = events => events.filter(e=>e.note).map(e=>({time:e.time, length:Math.max(.145,e.duration*.7),hz:pitch(e.note.string,e.note.fret).hz}));
const clicks=Array.from({length:8},(_,i)=>10+i);
const delayed=clicks.map(t=>t+.085);
assert.equal(calibrateTiming(clicks,delayed),85);
assert.equal(calibrateTiming(clicks,delayed.slice(0,6)),85);
assert.equal(calibrateTiming(clicks,delayed.slice(0,5)),null);
assert.equal(calibrateTiming(clicks,clicks.map((t,i)=>t+(i%2?.07:-.07))),null);
assert.equal(calibrateTiming(clicks,clicks.map((t,i)=>t+(i%2?.06:-.06))),0);
assert.equal(calibrateTiming(clicks,[...delayed,10.32]),85);

for(const lesson of lessons) {
  for(const bpm of new Set([30,60,91.5,100,200,lesson.bpm])) {
    const events=section(lesson,bpm);
    const result=evaluate(events,trace(events,ideal(events),.08),bpm,80);
    if (manualReason(lesson,{first:0,last:lesson.bars.length-1},bpm)) {
      if (result) assert.equal(validReport(result.report,lesson),false);
      continue;
    }
    assert.equal(metrics(result.report).overall,100,lesson.title+" "+bpm);
    assert.equal(result.report.streak,events.length);
    assert.ok(validReport(result.report,lesson));
    if(events.every(e=>e.note)) assert.equal(metrics(result.report).rests,null);
  }
}
const first=section(lessons[0]);
const [one,two]=ideal(first);
const score=(hits,delay=85)=>evaluate(first,trace(first,hits,.085),60,delay);
assert.equal(score([]),null);
for(const delta of [0,.1,-.1,-.101,.15,-.15]) {
  const result=score([{...one,time:10+delta},two]);
  assert.equal(result.report.pitchHits,2);
  assert.equal(result.report.rhythmHits,Math.abs(delta)<=.1?2:1);
  assert.equal(result.corrections[0].offset,Math.round(delta*1000));
}
const wrong=score([{...one,hz:55},two]);
assert.equal(wrong.corrections[0].received,"La1 (A1)");
assert.equal(wrong.corrections[1].result,"correct");
assert.equal(wrong.corrections[2].result,"correct");
const ringing=score([{...one,length:1.4}]);
assert.deepEqual(ringing.corrections.map(c=>c.result),["correct","ringing","missed","correct"]);
assert.equal(ringing.report.extra,0);
assert.equal(score([{...one,length:1.04},two]).report.quiet,2);
const extra=score([{...one,length:.2},{...one,time:10.35,length:.2},two]);
assert.equal(extra.report.extra,1);
assert.equal(metrics(extra.report).notes,2/3);
assert.equal(score([one,{...one,time:11.1,length:.2},two]).report.quiet,1);
assert.equal(score([one,{...one,time:11.1,length:.2},two]).report.extra,0);
for(const off of [-51,-50,50,51]) {
  const result=score([{...one,hz:one.hz*2**(off/1200)},two]);
  assert.equal(result.corrections[0].pitchOk,Math.abs(off)<=50);
}
const uncertain=score([one,{...two,hz:0}]);
assert.equal(metrics(uncertain.report).coverage,.75);
assert.equal(metrics(uncertain.report).overall,null);
for (const take of [[{...one,time:10.15},two],[{...one,hz:55},two],[one],[one,{...two,hz:0}],[two]]) {
  const received=[];
  const preview=liveReview(first,received,60,85);
  let published=[];
  for (const frame of trace(first,take,.085)) {
    received.push(frame);
    const closed=preview(frame.at);
    if(!closed) continue;
    assert.ok(closed.length>published.length);
    assert.ok(frame.at>=10+closed.length+.085);
    published=closed;
    if(closed.length<4) assert.ok(frame.at<14);
  }
  assert.deepEqual(published,score(take).corrections);
}
assert.equal(nextDrill(uncertain),undefined);
assert.equal(nextDrill(score([one],null)),undefined);
assert.equal(score([one,{...two,hz:0,length:.1}]).corrections[2].result,"unknown");
assert.equal(metrics(score([one,two],null).report).rhythm,null);
assert.equal(metrics(score([one,two],null).report).overall,null);
const final=section(lessons[11]);
const hits=ideal(final);
hits.find(h=>h.time>=14).hz=196;
assert.equal(evaluate(final,trace(final,hits),60,0).repeatBar,1);
function drillTake(bpm, mistake, entire=false) {
  const events=section(lessons[11],bpm,entire?0:1,entire?3:1);
  const played=ideal(events);
  if(mistake) played.find(h=>h.time>=events.find(e=>e.bar===1).time).hz=196;
  return evaluate(events,trace(events,played),bpm,0);
}
const original=drillTake(80,true,true);
const slow=nextDrill(original);
assert.deepEqual(slow,{bar:1,bpm:75,target:80,round:1,perfect:0});
const once=nextDrill(drillTake(75,false),slow);
assert.equal(once.perfect,1);
assert.equal(nextDrill(drillTake(75,false),once),undefined);
assert.equal(nextDrill(drillTake(75,true),once).bpm,70);
assert.equal(original.report.bpm,80);
assert.equal(original.report.last,3);
let floor=nextDrill(drillTake(42,true,true));
for(let round=1;round<=5;round++) {
  assert.equal(floor.round,round);
  assert.equal(floor.bpm,40);
  floor=nextDrill(drillTake(40,true),floor);
}
assert.equal(floor,undefined);
console.log("Correcciones en vivo, repaso de compás, recuperación de tempo y límite de cinco vueltas verificados.");
const rapid=section(lessons[5],120);
const eighths=ideal(rapid);
eighths[0].time+=.065;
assert.equal(evaluate(rapid,trace(rapid,eighths),120,0).corrections[0].timely,false);
const track=createTracker(48000,.005);
const repeated=Array.from({length:60},(_,i)=>{
  const at=i/50;
  const level=(i%20)<9?.09:.022;
  const packet=Float32Array.from({length:960},(_,j)=>level*Math.sin(2*Math.PI*41.203*(at+j/48000)));
  return {...track(packet,at),at};
});
assert.deepEqual(attacks(repeated).map(hit=>hit.time),[0,.4,.8]);
const fifths=section(lessons[4]);
const partial=evaluate(fifths,trace(fifths,ideal(fifths)).filter(f=>f.at<10.95||f.at>12),60,0);
assert.equal(partial.report.unknown,1);
assert.equal(metrics(partial.report).coverage,.875);
assert.notEqual(metrics(partial.report).overall,null);
console.log("Cien lecciones, calibración, omisiones, altura, pulso, silencios y cobertura verificados.");

// Drive the actual coach through a full calibrated attempt and its shorter
// repeats. Only the hardware analyser and the playback clock are substituted.
let publish, subscription, activeRun;
const capture=mock.module("../app/modules/bass/tuner.ts",{namedExports:{
  analyze(_source,_threshold,_quiet,callback) {
    assert.equal(publish,undefined);
    publish=callback;
    return ()=>{ publish=undefined; };
  },
}});
const {createCoach}=await import("../app/modules/bass/coach.ts");
const source={};
let connected=true;
const input={
  analysis:()=>connected?{source,status:"ready",threshold:.01}:undefined,
  subscribe(fn){subscription=fn;return ()=>{subscription=undefined;};},
};
function finish(complete) {
  const run=activeRun;
  activeRun=undefined;
  run?.guide.end(complete);
}
const player={
  stop:()=>finish(false),stopPreview(){},interruptGuide:()=>finish(false),
  play(run){assert.ok(run.countIn);activeRun=run;run.guide.begin(10,true);},
};
function performTake(badBar) {
  const events=plan(activeRun.steps,10,activeRun.bpm);
  const hits=ideal(events);
  if(badBar!=null)hits.find(h=>h.time>=events.find(e=>e.bar===badBar).time).hz=196;
  for(const frame of trace(events,hits))publish(frame);
  finish(true);
}
const coach=createCoach(input,player);
const unsubscribe=coach.watch();
for(const lesson of lessons) {
  const range={first:0,last:lesson.bars.length-1,countIn:false,repeat:false};
  for(const tempo of new Set([lesson.bpm,200])) {
    if(!manualReason(lesson,range,tempo)) continue;
    coach.start(lesson,range,tempo,"scored",true);
    assert.equal(coach.snapshot().status,"guided");
    assert.equal(publish,undefined);
    finish(true);
    assert.equal(coach.snapshot().last,undefined);
    assert.equal(coach.snapshot().drill,undefined);
  }
}
const exercise=lessons[11], range={first:0,last:3,countIn:false,repeat:false};
coach.start(exercise,{...range,repeat:true},72,"guided",false,"pop");
assert.ok(activeRun.repeat);
assert.equal(activeRun.band.style,"pop");
assert.equal(publish,undefined);
player.stop();
coach.start(exercise,range,72,"scored",false,"blues");
assert.equal(activeRun.band,undefined);
player.stop();
coach.start(exercise,range,80,"timing");
for(const t of clicks)publish({status:"note",onset:t,at:t+.12,hz:41.2,confidence:1});
finish(true);
assert.equal(coach.snapshot().delay,0);
coach.start(exercise,range,80,"scored",true,"pop");
assert.equal(activeRun.band.style,"pop");
assert.deepEqual(activeRun.steps,sequence(exercise,range));
performTake(1);
const saved=coach.snapshot().last;
assert.equal(saved.repeatBar,1);
for (const round of [1,2]) {
  assert.equal(coach.snapshot().drill.round,round);
  assert.equal(activeRun.band.style,"pop");
  assert.equal(activeRun.bpm,75);
  assert.ok(activeRun.steps.every(s=>s.bar===1));
  assert.equal(coach.snapshot().last,saved);
  assert.equal(coach.snapshot().live,undefined);
  performTake();
}
assert.equal(activeRun,undefined);
assert.equal(coach.snapshot().last,saved);
assert.equal(coach.snapshot().practiced.report.bpm,75);
assert.equal(saved.report.bpm,80);
assert.equal(range.last,3);
for (const cancel of [player.stop,player.interruptGuide,()=>{connected=false;subscription();}]) {
  coach.start(exercise,range,80,"scored",true);
  performTake(1);
  const original=coach.snapshot().last;
  assert.ok(coach.snapshot().drill);
  cancel();
  assert.equal(publish,undefined);
  assert.equal(activeRun,undefined);
  assert.equal(coach.snapshot().status,"idle");
  assert.equal(coach.snapshot().drill,undefined);
  assert.equal(coach.snapshot().last,original);
}
assert.equal(coach.snapshot().delay,null);
unsubscribe();
capture.restore();
console.log("Repaso del compás 2, informe original, pausa, interrupción del bloque y cambio de fuente verificados.");
