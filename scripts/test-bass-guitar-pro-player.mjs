import assert from "node:assert/strict";
import { binary } from "./bass-gp-fixtures.mjs";
import { createAudioBus } from "../app/modules/bass/context.ts";
import { readPiece } from "../app/modules/bass/guitar-pro/reader.ts";
import { performancePlan } from "../app/modules/bass/guitar-pro/performance.ts";
import { scoreTransport } from "../app/modules/bass/guitar-pro/transport.ts";
import { createScoreSynth, initialScoreMix, level } from "../app/modules/bass/guitar-pro/synth.ts";

const original = { ...readPiece("study.gp4",binary()), selected:0 };
const plan = performancePlan(original);
assert.throws(()=>performancePlan({...original,follow:false}),/tempo/);

function rig(score=plan, loaded=true) {
  const ctx = Object.assign(new EventTarget(),{ currentTime:0, state:"running" });
  const sent=[], active=new Set();
  let tick, opened=0, interrupt;
  const bus = {
    open(client) { assert.equal(client,"score"); opened++; return ctx; },
    release(client) { assert.equal(client,"score"); opened--; },
    onScoreInterrupt(fn) { interrupt=fn; return ()=>{interrupt=undefined;}; },
  };
  const player = scoreTransport(score,bus,{
    prepare:async()=>loaded,
    synth:()=>({
      play(cue){sent.push(cue);active.add(cue);},
      silence(){active.clear();}, dispose(){active.clear();}, update(){},
    }),
    watch(fn){tick=fn;return ()=>{tick=undefined;};},
  });
  const close=player.connect();
  assert.equal(opened,0);
  function advance(ms) {
    const end=ctx.currentTime+ms/1000;
    while (ctx.currentTime<end) {
      ctx.currentTime=Math.min(ctx.currentTime+.025,end);
      tick?.();
    }
  }
  return {player,ctx,advance,sent,active,close,opened:()=>opened,oldTick:()=>tick,interrupt:()=>interrupt()};
}
const near = (a,b)=>assert.ok(Math.abs(a-b)<.00001,a+" ≠ "+b);
for(const speed of [.5,1,1.5]) {
  const r=rig();
  r.player.speed(speed);
  await r.player.play();
  r.advance(40 + 8000 / speed + 1);
  near(r.sent[0].at,.04+8/speed);
  near(r.sent[0].duration,.25/speed);
  assert.equal(r.sent[0].hit.midi,43);
  assert.equal(r.player.snapshot().visit,4);
  assert.equal(r.player.snapshot().track,0);
  assert.equal(r.player.snapshot().pieceId,original.id);
  assert.equal(r.player.snapshot().variant,"original");
  assert.equal(r.player.maxLatenessMs(),0);
  r.advance(2000/speed+10);
  assert.equal(r.player.snapshot().state,"ended");
  assert.equal(r.opened(),0);
  assert.equal(r.sent.length,8);
}

const tie = structuredClone(original);
tie.events[5].kind="hold";
tie.events[5].origin=4;
tie.tempo.push({ start:tie.events[5].start,ms:8250,bpm:90 });
for(const speed of [.5,1]) {
  const r=rig(performancePlan(tie),false);
  r.player.speed(speed);
  r.player.seek(8000);
  await r.player.play();
  assert.equal(r.player.snapshot().fallback,true);
  near(r.sent[0].duration,.583/speed);
  r.advance(40+300/speed);
  const stale=r.oldTick();
  const before=r.player.snapshot().generation;
  r.player.pause();
  near(r.player.snapshot().ms,8300);
  assert.ok(r.player.snapshot().generation>before);
  assert.equal(r.active.size,0);
  r.advance(500);
  await r.player.play();
  assert.ok(r.sent.at(-1).continuation);
  near(r.sent.at(-1).duration,.283/speed);
  r.player.seek(8400);
  assert.equal(r.sent.at(-1).hit.event,4);
  assert.ok(r.sent.at(-1).continuation);
  r.player.speed(1.5);
  near(r.player.snapshot().ms,8400);
  near([...r.active].find(c => c.hit.event === 4).duration,.183/1.5);
  r.player.stop();
  stale();
  assert.equal(r.active.size,0);
  assert.equal(r.player.snapshot().state,"idle");
  assert.equal(r.opened(),0);
}

const band=structuredClone(original);
band.parts.push(...[33,25,0,41].map((program,i)=>({...band.parts[0],program,track:i+1,percussion:i===2})));
for(let i=1;i<5;i++) band.events.push({...band.events[4],part:i,midi:43+i});
const ensemble=performancePlan(band);
assert.deepEqual(ensemble.hits.slice(0,5).map(h=>h.sound),["bass","bass","guitar","drums","keys"]);
{
  const {player}=rig(ensemble);
  const mix=initialScoreMix(ensemble);
  mix.channels[1].volume=27;
  mix.channels[2].muted=true;
  mix.solo=2;
  player.setMix(mix);
  const before=structuredClone(player.mix());
  assert.equal(level(player.mix(),2),.65);
  assert.equal(level(player.mix(),1),0);
  player.toggleBass();
  assert.equal(level(player.mix(),0),0);
  assert.equal(level(player.mix(),1),.27);
  assert.equal(level(player.mix(),2),0);
  assert.equal(player.mix().solo,null);
  player.setMix({...player.mix(),master:40,click:20});
  player.toggleBass();
  assert.deepEqual(player.mix(),before);
  player.toggleBass();
  player.select(1);
  assert.deepEqual(player.mix(),before);
  player.toggleBass();
  assert.equal(level(player.mix(),1),0);
  assert.equal(level(player.mix(),0),.85);
  player.select(null);
  player.toggleBass();
  assert.deepEqual(player.mix(),before);
}

// Repeat a single occurrence, starting with a 3/4 count. Exiting midway
// through lap two must discard any already scheduled third lap.
const repeated = structuredClone(original);
repeated.visits[1].section="Estrofa";
repeated.visits[2].section="Estrofa";
repeated.bars[1].numerator=3;
repeated.events.push({...original.events[4],visit:1,start:3840,end:4320});
const passage=performancePlan(repeated);
assert.deepEqual(passage.sections,[{name:"Estrofa",first:1,last:2}]);
{
  const r=rig(passage);
  const region={first:1,last:1,countIn:true,repeat:true};
  for(const bounds of [{first:-1},{first:2},{last:5},{last:NaN}]) {
    assert.throws(()=>r.player.setRange({...region,...bounds}),/tramo/);
  }
  r.player.setRange(region);
  await r.player.play();
  assert.equal(r.player.snapshot().count,3);
  r.advance(40+1500+3200);
  assert.equal(r.player.snapshot().lap,2);
  assert.equal(r.sent.filter(e=>e.hit.sound==="click").length,3);
  const notes=r.sent.filter(e=>e.hit.sound==="bass");
  assert.equal(notes.length,2);
  near(notes[0].at,1.54);
  near(notes[1].at,3.54);
  r.player.repeat(false);
  r.advance(1000);
  assert.equal(r.player.snapshot().visit,2);
  assert.equal(r.sent.filter(e=>e.hit.sound==="bass").length,2);
  const prior=r.player.snapshot().ms;
  r.player.repeat(true);
  assert.equal(r.player.snapshot().ms,prior);
  assert.equal(r.player.snapshot().state,"playing");
  r.interrupt();
  assert.equal(r.player.snapshot().state,"paused");
  assert.equal(r.active.size,0);
  r.close();
}
{
  const r=rig();
  const pending=r.player.play();
  r.interrupt();
  await pending;
  assert.equal(r.opened(),0);
  assert.equal(r.sent.length,0);
  await r.player.play();
  r.ctx.state="suspended";
  r.ctx.dispatchEvent(new Event("statechange"));
  assert.match(r.player.snapshot().message,/audio/);
  r.ctx.state="running";
  r.advance(1000);
  assert.equal(r.player.snapshot().state,"paused");
  assert.equal(r.opened(),0);
  await r.player.play();
  r.close();
  assert.equal(r.opened(),0);
}

// Trace each source to its actual track node, through the master and limiter.
// The simulated amplifier is another client of the same context.
const param=()=>({value:0,setValueAtTime(n){this.value=n;},setTargetAtTime(n){this.value=n;},
  exponentialRampToValueAtTime(){},linearRampToValueAtTime(){}});
function node(extra={}) {
  return {connect(next){this.next=next;return next;},disconnect(){this.next=null;},...extra};
}
const sources=[];
const source=()=>node({frequency:param(),playbackRate:param(),start(){sources.push(this);},stop(){this.stopped=true;}});
const previous=globalThis.AudioContext;
try {
  globalThis.AudioContext=class extends EventTarget {
    state="running";currentTime=0;sampleRate=48000;destination={};
    createGain(){return node({gain:param()});}
    createWaveShaper(){return node();}
    createOscillator(){return source();}
    createBufferSource(){return source();}
    createBuffer(){return {getChannelData:()=>new Float32Array(9600)};}
    createBiquadFilter(){return node({frequency:param()});}
    async close(){this.state="closed";}
  };
  const bus=createAudioBus();
  const ctx=bus.open("input");
  const amp=ctx.createGain();
  amp.gain.value=.43;
  amp.connect(ctx.destination);
  const mix=initialScoreMix(ensemble);
  const synth=createScoreSynth(bus.open("score"),mix);
  assert.equal(bus.playing(),true);
  const channels=[];
  for(const hit of ensemble.hits.slice(0,5)) {
    synth.play({hit,at:0,duration:.25,continuation:false,offset:0});
    const first=sources.at(-1).next;
    channels.push((first.frequency ? first.next : first).next);
  }
  assert.equal(new Set(channels).size,5);
  const master=channels[0].next;
  assert.ok(channels.every(c=>c.next===master));
  assert.ok(master.next.curve.every(v=>Math.abs(v)<=.75));
  const signal=()=>channels.reduce((sum,ch,i)=>sum+ch.gain.value*(i+1),0);
  synth.update({...mix,solo:1});
  near(signal(),1.7);
  synth.update({...mix,solo:2});
  near(signal(),1.95);
  synth.update({...mix,master:0,click:0});
  assert.equal(master.gain.value,0);
  synth.dispose();
  assert.ok(sources.every(s=>s.stopped && !s.next));
  bus.release("score");
  assert.equal(bus.playing(),false);
  assert.equal(ctx.state,"running");
  assert.equal(amp.gain.value,.43);
  assert.equal(amp.next,ctx.destination);
  bus.release("input");
  assert.equal(ctx.state,"closed");
} finally {
  if(previous) globalThis.AudioContext=previous;
  else delete globalThis.AudioContext;
}
console.log("Guitar Pro · transporte, tempo, sostenidos, mezcla, bucles e interrupciones verificados.");
