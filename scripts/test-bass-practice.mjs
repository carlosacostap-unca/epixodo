import assert from "node:assert/strict";
import { lessons } from "../app/modules/bass/course.ts";
import { pitch } from "../app/modules/bass/practice.ts";
import { sequence } from "../app/modules/bass/sequence.ts";
import { attacks, calibrateTiming, evaluate, plan, metrics, validReport } from "../app/modules/bass/evaluation.ts";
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
  for(const bpm of [30,60,91.5,200]) {
    const events=section(lesson,bpm);
    const result=evaluate(events,trace(events,ideal(events),.08),bpm,80);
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
assert.equal(score([one,{...two,hz:0,length:.1}]).corrections[2].result,"unknown");
assert.equal(metrics(score([one,two],null).report).rhythm,null);
assert.equal(metrics(score([one,two],null).report).overall,null);
const final=section(lessons.at(-1));
const hits=ideal(final);
hits.find(h=>h.time>=14).hz=196;
assert.equal(evaluate(final,trace(final,hits),60,0).repeatBar,1);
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
console.log("Doce lecciones, calibración, omisiones, altura, pulso, silencios y cobertura verificados.");
