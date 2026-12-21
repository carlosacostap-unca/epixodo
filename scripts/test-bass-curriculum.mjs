import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalogue, lessons, lessonVersion, levels } from "../app/modules/bass/course.ts";
import { parsePattern } from "../app/modules/bass/curriculum/model.ts";
import { pitch } from "../app/modules/bass/practice.ts";
import { beatLabel, manualReason, sequence, transport } from "../app/modules/bass/sequence.ts";
import { plan } from "../app/modules/bass/evaluation.ts";
import { createVoices, initialMix, sampleFor } from "../app/modules/bass/sounds.ts";

const initial = JSON.parse(readFileSync(new URL("./fixtures/bass-initial.json",import.meta.url)));
assert.deepEqual(levels[0].lessons.map(({id,version,title,bpm,bars})=>[id,version,title,bpm,bars]),initial);
assert.deepEqual(levels.map(level=>level.lessons.length),[12,10,10,10,10,10,10,10,10,8]);
assert.equal(new Set(levels.map(level=>level.id)).size,10);
assert.equal(new Set(lessons.map(l=>l.title)).size,100);
assert.equal(catalogue.size,100);
for (const index of [0,1,2,3]) assert.equal(new Set(lessons.map(l=>l.steps[index])).size,100);

const whole = l => ({ first:0,last:l.bars.length-1,repeat:false,countIn:false });
const get = id => lessonVersion(id,1);
const score = l => sequence(l,whole(l));
const attacks = notes => notes.filter(n=>n && !n.hold);
for (const [index,l] of lessons.entries()) {
  assert.match(l.id,/^[a-z0-9-]{1,80}$/);
  assert.equal(lessonVersion(l.id,l.version),l);
  assert.equal(lessonVersion(l.id,l.version+1),undefined);
  assert.equal(catalogue.get(l.id).prerequisite,lessons[index-1]?.id);
  assert.equal(catalogue.get(l.id).number,index+1);
  const fields = [l.title,l.objective,l.concept,...l.steps,l.criterion];
  assert.equal(new Set(fields).size,8);
  assert.ok(fields.every(field=>field.trim().length>=5),l.id);
  for(const bar of l.bars) {
    assert.ok(attacks(bar).length,l.id);
    assert.equal(bar.reduce((n,note)=>n+(note?.hold?0:(note?.span??1)*16/bar.length),0),16,l.id);
  }
  const steps=score(l);
  const visible=[],scheduled=[];
  const clock=transport(steps,0,0,l.bpm,false,e=>{scheduled.push(e);return ()=>{};},e=>visible.push(e));
  const seconds=l.bars.length*240/l.bpm;
  for (let i=0;i<=Math.ceil(seconds*50)+1;i++) clock.tick(i/50);
  assert.deepEqual(visible,scheduled,l.id);
  assert.deepEqual(visible.map(e=>e.note),l.bars.flat(),l.id);
  assert.equal(visible.filter(e=>Number.isInteger(e.beat)).length,l.bars.length*4);
  const events=plan(steps,0,l.bpm);
  const starts=scheduled.filter(e=>!e.note?.hold);
  assert.equal(events.length,starts.length);
  events.forEach((e,i)=>{
    assert.ok(Math.abs(e.time-starts[i].time)<1e-8,l.id);
    assert.ok(Math.abs(e.duration-starts[i].duration*(e.note?.span??1))<1e-8);
  });
  assert.ok(Math.abs(events.at(-1).time+events.at(-1).duration-seconds)<1e-8,l.id);
}
for (const bad of ["", "40 40", "40:15","30:16 30:1","40:0 40:16","40:8 30","40:2.5",
  "50 10 20 30","113:16","40 - ~ -","~ 40 30 10","42h1:16","43p5:16","31s0:16","40h13:16","T41p0:16"]) {
  assert.throws(()=>parsePattern(bad),bad);
}
const sixteenths=get("dieciseis");
assert.deepEqual(plan(score(sixteenths),0,60).map(e=>e.time),Array.from({length:16},(_,i)=>i*.25));
assert.deepEqual(score(sixteenths).slice(0,4).map(s=>beatLabel(s.beat)),["1","e","y","a"]);
assert.ok(manualReason(sixteenths,whole(sixteenths),101));
assert.equal(manualReason(sixteenths,whole(sixteenths),100),undefined);
assert.deepEqual(plan(score(get("blancas")),0,60).map(e=>[e.time,e.duration,!!e.note]),
  [[0,2,true],[2,2,true],[4,3,true],[7,1,false]]);
const sustained=[];
const changing=transport(score(get("blancas")),0,0,60,false,e=>{sustained.push(e);return ()=>{};},()=>{});
changing.tick(0);
changing.tempo(120,.2);
for (let tick=1;tick<=500;tick++) changing.tick(tick/100);
assert.deepEqual(sustained.map(e=>e.time),[0,1,2,2.5,3,3.5,4,4.5]);
assert.deepEqual(get("cruce-impar").bars.flat().map(n=>n?.string??0),[4,4,4,3,3,3,2,2,2,3,3,3,4,4,4,0]);

// Reference answers use sounding pitches, independent of the string/fret notation.
const labels = id => attacks(get(id).bars.flat()).map(n=>pitch(n.string,n.fret).label.split(" ")[0]).join(" ");
const answers = {
  "mapa-mi":"Mi1 Fa1 Sol1 La1 La1 Sol1 Fa1 Mi1",
  "mapa-la":"La1 Si1 Do2 Re2 Re2 Do2 Si1 La1",
  "mapa-re":"Re2 Mi2 Fa2 Sol2 Sol2 Fa2 Mi2 Re2",
  "mapa-sol":"Sol2 La2 Si2 Do3 Do3 Si2 La2 Sol2",
  alteraciones:"Fa1 Fa♯1 Sol1 Sol1 Fa♯1 Fa1",
  unisonos:"La1 La1 Re2 Re2 Sol2 Sol2 Sol2 Sol2",
  "traste-siete":"Si1 Si1 Mi2 Mi2 La2 La2 Re3",
  "octavas-forma":"Sol1 Sol2 La1 La2 Do2 Do3 Re2 Re3",
  doce:"Mi1 Mi2 La1 La2 Re2 Re3 Sol2 Sol3",
  mirador:"Do2 Do3 Re2 Re3 Mi2 Mi3 Fa2 Fa3 Fa3 Re3 Do3 La2 Sol2 Sol2 Sol1",
  intervalo:"Do2 Re2 Do2 Mi2 Do2 Fa2 Do2 Sol2",
  terceras:"La1 Do2 La1 La1 Do♯2 La1",
  mayor:"Do2 Re2 Mi2 Fa2 Sol2 La2 Si2 Do3",
  menor:"La1 Si1 Do2 Re2 Mi2 Fa2 Sol2 La2",
  centro:"Do2 Mi2 Sol2 Mi2 Re2 Si1 Do2",
  "triada-mayor":"Do2 Mi2 Sol2 Do3 Sol2 Mi2 Do2",
  "triada-menor":"La1 Do2 Mi2 La2 Mi2 Do2 La1",
  septima:"Sol2 Si2 Re3 Fa3 Re3 Si2 Sol2",
  grados:"Do2 Fa2 Sol2 Do2 Do2 Fa2 Sol2",
  farol:"Do2 Mi2 Sol2 Do3 Fa2 La2 Do3 La2 Sol2 Si2 Re3 Fa3 Do3 Sol2 Mi2 Do2",
};
for (const [id,answer] of Object.entries(answers)) assert.equal(labels(id),answer,id);
const chords = {
  raices:"E C G D", "dos-apoyos":"EB CG GD DA", "pulso-octava":"EEE CCC GGG DDD",
  triangulo:"EBEB CGCG GDGD DADA", "tercera-color":"EGBG CEGE GBDB DF♯AF♯",
  arpegios:"EGBE CEGC GBDG DF♯AD", inversion:"CEGE BDGD ACEC FACA",
  paso:"CGB AEG FCF♯ GD", rueda:"CGAE FCGD CGAE FCG", puerto:"EBEG CEG GDGB DF♯AD EBG CGCG GBD DA",
};
for(const [id,reference] of Object.entries(chords)) {
  assert.equal(get(id).bars.map(b=>attacks(b).map(n=>pitch(n.string,n.fret).letter).join("")).join(" "),reference,id);
}
const accents = ["0,4|0,4","0,4|0,4","0|0","0|0|0|0","0|0","0,7|7|7|4","0,8","0,14|0","4|4","4|4|4|4"];
levels[6].lessons.forEach((l,index)=>{
  assert.equal(l.title.split(" · ")[0],["Rock","Blues","Pop","Funk","Reggae"][Math.floor(index/2)]);
  assert.equal(l.bars.map(b=>b.flatMap((n,i)=>n?.accent?[i]:[]).join(",")).join("|"),accents[index]);
});
for (const l of [...levels[7].lessons,...levels[8].lessons]) assert.ok(manualReason(l,whole(l),40));
for (const [piece,count] of [[get("camino-de-sal"),12],[get("rio-de-vuelta"),18]]) {
  assert.equal(piece.bars.length,count);
  assert.deepEqual(piece.sections.flatMap(part=>sequence(piece,part)),score(piece));
  for(const part of piece.sections.slice(1)) {
    assert.deepEqual([...new Set(sequence(piece,{first:part.first-1,last:part.first}).map(e=>e.bar))],[part.first-1,part.first]);
  }
  assert.equal(piece.bars.at(-1).at(-1),null);
}

// Render against an instrumented Web Audio graph with no microphone or sample downloads.
const voices=[],params=[];
function param() {
  const events=[];
  params.push(events);
  return {setValueAtTime:(v,t)=>events.push(["set",v,t]),linearRampToValueAtTime:(v,t)=>events.push(["linear",v,t]),
    exponentialRampToValueAtTime:(v,t)=>events.push(["ramp",v,t])};
}
const node=()=>({connect:dest=>dest,disconnect(){},start(){voices.push(this);},stop(t){this.end=t;}});
const context={sampleRate:44100,createGain:()=>({...node(),gain:param()}),createOscillator:()=>({...node(),frequency:param()}),
  createBiquadFilter:()=>({...node(),frequency:param()}),createBuffer:()=>({getChannelData:()=>[1]}),createBufferSource:node};
const graph=createVoices(context,initialMix);
for(const lesson of lessons) {
  for(const e of score(lesson)) {
    voices.length=params.length=0;
    graph.schedule({...e,time:0,duration:e.beats},"clean",false);
    const drums=Number.isInteger(e.beat)?3:0;
    const n=e.note;
    if(!n || n.hold) { assert.equal(voices.length,drums); continue; }
    assert.equal(voices.length-drums,n.articulation==="slap"?5:3);
    assert.equal(voices[0].end,e.beats*(n.span??1));
    assert.equal(params[1][1][1],.18*(n.accent?1.3:1));
    if(n.articulation==="slap") assert.match(sampleFor(n,"clean").url,/slap-/);
    if(n.target!==undefined) {
      const [method,hz,time]=params[0].at(-1);
      assert.equal(time,e.beats*(n.articulation==="s"?.7:.5));
      assert.equal(method,n.articulation==="s"?"ramp":"set");
      assert.ok(Math.abs(hz-pitch(n.string,n.target).hz)<1e-6);
    }
  }
}
graph.stop();
console.log("100 fichas, 12 originales, ritmos, posiciones, acordes, articulaciones y piezas verificados.");
