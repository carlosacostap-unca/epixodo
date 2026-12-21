import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { begin, cueIndex, cursor, follow, limits, score } from "../app/modules/bass/youtube/follow.ts";

const video="M7lc1UVf-VE";
const example=JSON.parse(readFileSync(new URL("../public/bass/guia-acordes.json",import.meta.url)));
const guide={...example,videoId:video};
assert.deepEqual(score(example,video),[]);
assert.deepEqual(score(example,null),[]);
assert.deepEqual(score(guide,"12345678901"),[]);
const cues=score(guide,video);
const at=ms=>cues[cueIndex(cues,ms)];
assert.equal(at(3999).chord,undefined);
assert.equal(at(4000).chord.label,"Mi menor");
assert.deepEqual(at(7999).note,{string:4,fret:0});
assert.equal(cues[cueIndex(cues,7999)+1].chord.symbol,"C");
assert.deepEqual(at(8000).note,{string:3,fret:3});
assert.equal(at(12000).chord,null);
assert.equal(at(12000).note,undefined);
assert.equal(at(22000),undefined);
const broken=structuredClone(guide);
broken.sections[2].start=15000;
broken.sections[2].segments[0].start=15500;
const gaps=score(broken,video);
assert.equal(gaps[cueIndex(gaps,14000)].section,"");
assert.equal(gaps[cueIndex(gaps,15000)].chord,undefined);

const sample=(ms,at=ms,state="playing",rate=1)=>({session:1,video,seconds:ms/1000,at,state,rate,canSeek:true,duration:120});
for(const speed of [.5,1]){
  let max=0, last, frame=0;
  for(let t=0;t<=60000;t++){
    if(t%100===0) last=sample(t*speed,t,"playing",speed);
    if(t%17===0) frame=cursor(last,t);
    max=Math.max(max,Math.abs(frame-t*speed));
  }
  assert.ok(max<=100);
  console.log("Error visual máximo simulado",speed+"×",max,"ms");
}
assert.equal(cursor(sample(4000),4500),4200);
assert.equal(cursor(sample(4000,10,"buffering"),5000),4000);
assert.equal(cursor({...sample(45000,10,"buffering"),frozenSeconds:4},5000),4000);
assert.equal(cursor(sample(4000,10,"paused"),5000),4000);
assert.equal(cursor(sample(45000,600),600),45000);
const point=Object.freeze(sample(7850));
assert.equal(at(cursor(point,7850,150)).chord.symbol,"C");
assert.equal(at(cursor(point,7850,0)).chord.symbol,"Em");
assert.equal(cursor(point,7850,2000),8850);
assert.equal(cursor(point,7850,-2000),6850);

const range={start:4000,end:8000};
assert.equal(limits(range,8000),"");
for(const start of [NaN,-1,8000,9000]) assert.ok(limits({start,end:8000},10000));
assert.ok(limits(range,7900));
const first=sample(1000,0);
const pending=begin(range,true,first,0);
assert.equal(follow(pending,first,4999).loop,pending);
assert.match(follow(pending,first,5000).notice,/confirmó/);
assert.match(follow(pending,sample(4500,100),100).notice,/incompleta/);
assert.equal(follow(pending,sample(4000,100,"buffering"),100).loop,pending);
assert.equal(follow(begin(range,false,first,0),sample(4000,100),100).loop,undefined);
let loop=pending,seeks=0,starts=0;
for(let turn=0;turn<2;turn++){
  for(let pos=3800;pos<=8000;pos+=100){
    const now=turn*4300+pos-3700;
    const step=follow(loop,sample(pos,now),now);
    if(step.seek) seeks++;
    if(step.loop.phase==="inside" && loop.phase!=="inside") starts++;
    loop=step.loop;
    if(pos<4000) assert.equal(loop.phase,"before");
    if(pos===8000){
      assert.equal(loop.phase,"seeking");
      assert.equal(follow(loop,sample(8100,now+100),now+100).seek,undefined);
    }
  }
}
assert.equal(seeks,2);
assert.equal(starts,2);
const inside=follow(pending,sample(4100,200),200).loop;
for(const next of [sample(9000,300),sample(1200,300),{...sample(4200,300),session:2}]){
  const result=follow(inside,next,300);
  assert.equal(result.loop,undefined);
  assert.equal(result.seek,undefined);
}
console.log("Guía de YouTube y bucles OK");
