import assert from "node:assert/strict";
import {format,levels,modes,openStrings,positions,pulse,round,same} from "../app/modules/bass/ear/music.ts";
import {advance,prepare} from "../app/modules/bass/ear/round.ts";
import {readAnswer,rhythm} from "../app/modules/bass/ear/answer.ts";
import {createTracker} from "../app/modules/bass/tracker.ts";
import {noteAt} from "../app/modules/bass/practice.ts";

for(const mode of Object.keys(modes)) for(const level of levels.keys()) for(let seed=0;seed<60;seed++) {
  const questions=round(mode,level,seed);
  assert.deepEqual(questions,round(mode,level,seed));
  assert.equal(questions.length,5);
  for(const q of questions){
    assert.equal(new Set(q.options.map(o=>format(q,o))).size,4);
    assert.equal(q.options.filter(o=>same(o,q.answer)).length,1);
    assert.equal(q.hints.length,2);
    if(mode==="rhythm"){
      assert.equal(q.sounds.length,8);
      assert.ok(q.sounds.includes(1)&&q.sounds.includes(0));
      continue;
    }
    for(const n of q.sounds){
      assert.ok(n>=28&&n<=55&&positions(n).length);
      for(const {string,fret} of positions(n)) assert.equal(openStrings[4-string]+fret,n);
    }
    if(mode==="intervals") assert.ok(Math.abs(q.sounds[1]-q.sounds[0])<=12);
    if(mode==="phrases")assert.ok(q.answer.length>=2&&q.answer.length<=5);
    if(mode==="roots"){
      assert.ok(q.sounds.some(n=>n%12===q.answer[0]));
      assert.equal(new Set(q.options.map(o=>o[0]%12)).size,4);
    }
  }
}
const fifth=round("intervals",0,1)[3];
assert.deepEqual(fifth.sounds,[28,35]);
assert.match(fifth.explanation,/7 semitonos.*quinta justa/);
const chord=round("roots",2,12)[4];
assert.deepEqual(chord.sounds,[37,40,45]);
assert.equal(format(chord,chord.answer),"La");
assert.match(chord.explanation,/Do♯2 es la nota más grave/);
const notes=round("notes",0,1);
assert.deepEqual(positions(notes[2].answer[0]),[{string:4,fret:5},{string:3,fret:0}]);
let state=prepare(notes);
const step=(type,answer)=>{state=advance(state,{type,answer});};
step("reveal");assert.equal(state.phase,"ready");
step("heard");step("heard");step("hint");step("submit",[28]);step("submit",[43]);step("reveal");step("next");
step("heard");step("reveal");step("next");
step("heard");step("submit",[33]);step("next");
step("heard");step("submit",[35]);step("submit",[33]);step("next");
step("heard");step("submit",[38]);step("reveal");step("next");step("next");
assert.equal(state.phase,"summary");
assert.deepEqual(state.results.map(r=>r.outcome),["helped","skipped","solo","wrong","wrong"]);
console.log("Oído · 900 rondas reproducibles, posiciones, opciones y resultados únicos verificados.");

const phrase=round("phrases",1,1)[0];
const rate=48000,hop=rate/50,track=createTracker(rate,.01);
const frames=[];
function sound(n,blocks){
  for(let i=0;i<blocks;i++){
    const at=frames.length*.02;
    const samples=Float32Array.from({length:hop},(_,j)=>n ? .18*Math.sin(2*Math.PI*noteAt(n).hz*(at+j/rate)) : 0);
    frames.push({...track(samples,at),at:at+.02});
  }
}
sound(28,55);sound(null,10);
for(const n of phrase.answer){sound(n,24);sound(null,7);}
assert.deepEqual(readAnswer(phrase,frames,1,4,null),phrase.answer);
assert.equal(readAnswer(phrase,frames,3.9,4,null),undefined);
assert.equal(readAnswer(phrase,[...frames,{status:"unstable",onset:2.96,at:3.15}],1,4,null),undefined);
const beat=round("rhythm",1,1)[0];
const times=beat.answer.flatMap((hit,i)=>hit?[i*pulse/2]:[]);
assert.deepEqual(rhythm(times),beat.answer);
const hits=times.map(t=>({at:t+.2,status:"note",confidence:1,onset:t+.1,hz:55}));
assert.equal(readAnswer(beat,hits,0,4*pulse,null),undefined);
assert.deepEqual(readAnswer(beat,hits,0,4*pulse,100),beat.answer);
assert.deepEqual(readAnswer(notes[2],[{status:"note",at:1,onset:.8,confidence:1,hz:110}],0,2,null),[45]);
console.log("Oído · frase sintética, cola del ejemplo, ataques sostenidos, inestabilidad y ritmo calibrado verificados.");
