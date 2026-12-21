import assert from "node:assert/strict";
import { noteAt, pitch } from "../app/modules/bass/practice.ts";
import { cents, estimate } from "../app/modules/bass/detector.ts";
import { createTracker } from "../app/modules/bass/tracker.ts";
import { tuning } from "../app/modules/bass/tuning.ts";
import { createTuner } from "../app/modules/bass/tuner.ts";
import { createAudioBus } from "../app/modules/bass/context.ts";

const rates = [44100, 48000, 96000];
const strings = [4,3,2,1].map(string => pitch(string,0).hz);
const positions = Array.from({length:28}, (_,i) => noteAt(28+i).hz);
function signal(hz, rate, kind = "clean", seconds = .1) {
  let seed = 81;
  return Float32Array.from({ length: Math.round(rate * seconds) }, (_,i) => {
    const t = i / rate, phase = 2 * Math.PI * hz * t;
    seed = Math.imul(1664525, seed) + 1013904223 >>> 0;
    const noise = seed / 2147483648 - 1;
    switch (kind) {
      case "silent": return 0;
      case "noise": return .08 * noise;
      case "soft": return .018 * Math.min(1,t/.045) * Math.sin(phase);
      case "overlap": return .1 * (Math.sin(phase) + Math.sin(2*Math.PI*73.42*t));
      case "harmonics": return .02*Math.sin(phase) + .18*Math.sin(2*phase) + .03*Math.sin(3*phase);
      case "slap": return .04*Math.sin(phase/2) + .03*Math.sin(phase) + .15*Math.sin(2*phase) + .085*Math.sin(3*phase);
      case "noisy": return .08*Math.sin(phase) + .02*noise;
      default: return .1*Math.sin(phase);
    }
  });
}

// Baseline: first strong peak of normalized autocorrelation.
function autocorrelation(samples, rate) {
  const stride = Math.round(rate/4800);
  const data = samples.filter((_,i) => i % stride === 0);
  const limit = Math.floor(rate / stride / 32);
  let prev = 0, before = 0;
  for(let lag = Math.floor(rate / stride / 225);lag <= limit;lag++) {
    let xx = 0, yy = 0, xy = 0;
    for(let i = 0;i < data.length-limit;i++) {
      xx += data[i]**2;
      yy += data[i+lag]**2;
      xy += data[i] * data[i+lag];
    }
    const score = xy / Math.sqrt(xx*yy);
    if(prev > .9 && score < prev) {
      const offset = (before-score)/(2*(before-2*prev+score));
      return rate / stride / (lag-1+offset);
    }
    before = prev;
    prev = score;
  }
}

for (const rate of rates) {
  const cases = positions.flatMap(hz => ["clean","harmonics","noisy","soft"].map(kind=>({hz,kind,samples:signal(hz,rate,kind,.16)})));
  for (const method of [autocorrelation,estimate]) {
    let missed=0, octaves=0, worst=0, latency=0, windows=0;
    const start = performance.now();
    for(const {hz,kind,samples} of cases) {
      let result;
      for(let step=0;step<=3 && !result;step++) {
        const offset = step * rate / 50;
        windows++;
        result = method(samples.subarray(offset,offset+rate/10),rate);
        latency = Math.max(latency,100+20*step);
      }
      const measured = result?.hz ?? result;
      if (!measured) {missed++;console.log("Sin lectura",hz,kind);continue;}
      const error = Math.abs(cents(measured,hz));
      if (Math.abs(error-1200)<100) octaves++;
      if (kind==="clean") worst=Math.max(worst,error);
      if (method===estimate) assert.ok(error<(kind==="clean"?3:10),[rate,hz,kind,error].join(" "));
    }
    const ms = (performance.now()-start)/windows;
    console.log(rate,method.name,cases.length,"casos",missed,"sin lectura",octaves,"octavas",worst.toFixed(2),"cents máx. limpios",latency,"ms máx.",ms.toFixed(3),"ms/ventana");
    if (method===estimate) assert.equal(missed,0);
  }
  for(const kind of ["silent","noise","overlap"]) assert.equal(estimate(signal(strings[0],rate,kind),rate),undefined,kind);
}

function trackTone(hz, rate=48000, kind="clean", threshold=.005, wait=false) {
  const track = createTracker(rate, threshold, wait);
  const data = signal(hz,rate,kind,.6);
  const frames = [];
  const push = (samples) => {
    for(let offset=0; offset < samples.length; offset+=rate/50) {
      frames.push(track(samples.subarray(offset, offset+rate/50), 5 + frames.length*.02));
    }
  };
  push(data);
  return { frames, push, last: () => frames.at(-1) };
}
for (const rate of rates) {
  for (const [index,hz] of strings.entries()) {
    const {frames,last,push} = trackTone(hz,rate);
    assert.equal(frames.findIndex(f=>f.status==="note"),6);
    assert.equal(frames.findIndex(f=>f.centered),19);
    assert.ok(Math.abs(frames[6].time - 5.09)<1e-6);
    assert.equal(last().onset,5);
    assert.ok(last().confidence>.95);
    assert.equal(tuning(last(),"auto",4).instruction,"Afinada");
    assert.equal(tuning(last(),"auto",4).target.string,4-index);
    push(signal(hz,rate,"silent"));
    assert.equal(last().status,"silent");
    push(signal(hz,rate,"noise"));
    assert.equal(last().status,"unstable");
    push(signal(hz,rate,"harmonics",.6));
    assert.equal(last().midi,28+index*5);
    assert.equal(last().onset,5.8);
  }
  for(const [i,hz] of positions.entries()) {
    const {last} = trackTone(hz,rate);
    assert.equal(last().midi,i+28);
    assert.ok(Math.abs(cents(last().hz,hz))<=3);
    assert.equal(tuning(last(),"chromatic",4).target,undefined);
    assert.equal(tuning(last(),"chromatic",4).measured.label,noteAt(28+i).label);
  }
  assert.equal(trackTone(strings[0],rate,"soft").last().midi,28);
  assert.equal(trackTone(strings[0],rate,"soft",.04).last().status,"silent");
  assert.equal(trackTone(strings[0],rate,"overlap").last().status,"unstable");
  assert.equal(trackTone(strings[2],rate,"slap").last().midi,38);
  assert.equal(trackTone(strings[3],rate,"slap").last().midi,43);
}
assert.deepEqual(pitch(4,5),pitch(3,0));
const base = trackTone(55).last();
for(const offset of [-6,-5,0,5,6,100,101,500]) {
  const frame = {...base,hz:55*2**(offset/1200)};
  const manual = tuning(frame,"manual",3);
  assert.equal(manual.target.hz,55);
  assert.ok(Math.abs(manual.deviation-offset)<1e-6);
  assert.equal(manual.instruction,offset < -5?"Subí":offset>5?"Bajá":"Afinada");
  assert.equal(tuning(frame,"auto",4).instruction.includes("Elegí"),offset===101);
}
const afterReference=trackTone(55,48000,"clean",.005,true);
assert.equal(afterReference.last().status,"waiting");
afterReference.push(signal(55,48000,"silent"));
assert.equal(afterReference.last().status,"silent");
afterReference.push(signal(55,48000,"clean",.6));
assert.equal(afterReference.last().midi,33);
console.log("Afinador verificado en las cuatro cuerdas, 28 alturas, silencios, reataque y tolerancias.");

// The source can disappear while the worklet is loading or while a worker
// message is still in flight. Neither may publish a stale reading.
const workers = [];
let notify, completeLoad;
const loading = new Promise(resolve => { completeLoad = resolve; });
const context = { sampleRate:48000, currentTime:1, audioWorklet:{addModule:()=>loading} };
const source = {context,connect(){},disconnect(){}};
let live = source;
const input = {
  subscribe(fn) { notify=fn; return ()=>{notify=undefined;}; },
  analysis: () => live && {source:live,threshold:.005,status:"ready"},
};
globalThis.window={setInterval,clearInterval};
globalThis.Worker=class {
  constructor(){ workers.push(this); }
  postMessage({port}){ this.port=port; }
  terminate(){ this.port.close(); this.closed=true; }
};
globalThis.AudioWorkletNode=class {
  port={postMessage(port){port?.close();}};
  disconnect(){}
};
const tuner=createTuner(input,createAudioBus());
const close=tuner.start();
live=undefined;
notify();
completeLoad();
await loading;
assert.equal(workers.length,0);
assert.equal(tuner.snapshot().status,"disconnected");
live=source;
notify();
await loading;
assert.equal(workers.length,1);
const reading={...base,time:1};
workers[0].onmessage({data:reading});
assert.equal(tuner.snapshot().status,"note");
live={...source};
notify();
await loading;
assert.ok(workers[0].closed);
workers[0].onmessage({data:reading});
assert.equal(tuner.snapshot().status,"starting");
close();
assert.ok(workers[1].closed);
assert.equal(tuner.snapshot().status,"off");
delete globalThis.Worker;
delete globalThis.AudioWorkletNode;
delete globalThis.window;
console.log("Cambio de entrada, liberación y descarte de lecturas tardías verificados.");
