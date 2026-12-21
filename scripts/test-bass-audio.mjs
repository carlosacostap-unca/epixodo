import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { freeBand, bandSteps, bandsFor } from "../app/modules/bass/band.ts";
import { lessons } from "../app/modules/bass/course.ts";
import { sequence, transport } from "../app/modules/bass/sequence.ts";
import { pitch } from "../app/modules/bass/practice.ts";
import { sampleFor, timbres } from "../app/modules/bass/sounds.ts";
import { calibrate, createInput, measure } from "../app/modules/bass/input.ts";
import { createPlayer } from "../app/modules/bass/audio.ts";
import { createAudioBus } from "../app/modules/bass/context.ts";

const range = { first: 0, last: 0, countIn: false, repeat: false };
const first = sequence(lessons[0], range);
for (const lesson of lessons) {
  const events = sequence(lesson, { ...range, last: lesson.bars.length - 1 });
  assert.equal(events.reduce((n, e) => n + e.beats, 0), lesson.bars.length * 4);
  assert.deepEqual(events.map(e => e.note), lesson.bars.flat());
}
for (const style of Object.keys(timbres)) {
  for (let string = 1; string <= 4; string++) for (let fret = 0; fret <= 12; fret++) {
    const sample = sampleFor({string, fret}, style);
    assert.ok(existsSync(new URL("../public" + sample.url, import.meta.url)));
    assert.ok(sample.rate >= 0.86 && sample.rate <= 1.14);
  }
}
function clock(steps, tempo, index = 0, repeat = false) {
  const plan = [], visible = [];
  const control = transport(steps, 0, index, tempo, repeat, event => {
    plan.push(event);
    return () => plan.splice(plan.indexOf(event), 1);
  }, event => visible.push(event));
  return { ...control, plan, visible };
}
const regular = clock(first, 60);
for (let i = 0; i < 400; i++) assert.ok(regular.tick(i / 100));
assert.equal(regular.tick(4), false);
assert.deepEqual(regular.plan.map(e => [e.time, e.duration, !!e.note]), [[0,1,true],[1,1,false],[2,1,true],[3,1,false]]);
const eighths = clock(sequence(lessons[5], range), 60);
for (let i = 0; i < 400; i++) eighths.tick(i / 100);
assert.deepEqual(eighths.visible.map(e => e.time), [0,.5,1,1.5,2,2.5,3,3.5]);
const motion = clock(sequence(lessons[5], range),60,-4,true);
for(let i=0;i<8400;i++){
  const now=i/100;
  motion.tick(now);
  const frame=motion.position(now);
  assert.ok(Math.abs(frame.beat-(now-4))<1e-8);
  assert.equal(frame.event.turn,Math.max(1,Math.floor(now/4)));
  assert.equal(frame.bpm,60);
  assert.ok(frame.nextTime>now);
}
assert.equal(motion.visible.length,4+20*8);
assert.equal(motion.visible[4].duration,.5);
assert.equal(motion.visible[4].offset,0);
const scheduled=motion.plan.length;
for(let i=0;i<30;i++)assert.equal(motion.position(83.75).beat,79.75);
assert.equal(motion.plan.length,scheduled);
motion.loop(false,83.97);
assert.equal(motion.position(83.99).beat,79.99);
assert.equal(motion.tick(84),false);
const stalled=clock(first,60,0,true);
stalled.tick(0);
stalled.tick(.96);
stalled.tick(12.25);
assert.deepEqual(stalled.visible.map(e=>e.time),[0,12]);
assert.equal(stalled.position(12.25).beat,12.25);
assert.equal(stalled.position(12.25).event.turn,4);
assert.equal(stalled.plan.length,3);
const halfSpeed = clock(sequence(lessons[11], {...range, first:1,last:2}), 36, -4, true);
for (let i=0; i < (4 + 20 * 8) * 60 / 36; i+=0.01) halfSpeed.tick(i);
assert.equal(halfSpeed.visible.filter(e => e.bar === -1).length, 4);
for (let i=0; i<20; i++) {
  const loop = halfSpeed.visible.slice(4 + 8*i, 12 + 8*i);
  assert.deepEqual(loop.map(e => e.bar), [1,1,1,1,2,2,2,2]);
  assert.ok(Math.abs(loop[0].time - (4 + i*8)*60/36) < 1e-8);
}
const changed = clock(first, 60);
changed.tick(0);
changed.tick(0.96);
assert.equal(changed.plan.length, 2);
changed.tempo(80, 0.97);
assert.equal(changed.position(.98).beat,.98);
assert.equal(changed.plan.length, 1);
for (const t of [1,1.75,2.5]) changed.tick(t);
assert.deepEqual(changed.visible.map(e => e.time), [0,1,1.75,2.5]);
assert.equal(changed.position(2.875).beat,3.5);
assert.equal(changed.position(2.875).bpm,80);
const resumed = clock(first, 60, changed.visible[2].index);
resumed.tick(0);
assert.equal(resumed.cursor(), 2);
for (const stopAt of [3.2, 3.97]) {
  const lastBeat = clock(first,60,0,true);
  for (let i=0; i<=stopAt*100; i++) lastBeat.tick(i/100);
  lastBeat.loop(false, stopAt);
  assert.equal(lastBeat.tick(4), false);
  assert.equal(lastBeat.plan.length, 4);
}
console.log("Tablaturas, muestras, corcheas, cuenta previa, cambios de tempo y 20 vueltas verificados.");

const frames = rms => Array.from({length: 20}, () => ({rms, peak: rms * 1.5}));
const quiet = frames(0.001);
assert.equal(measure(new Float32Array([.5,-.5])).rms, .5);
assert.equal(calibrate(quiet, frames(.05)).issue, "");
assert.equal(calibrate(quiet, frames(.01)).boost, 16);
assert.equal(calibrate(quiet, frames(.7)).boost, 1);
assert.match(calibrate(quiet, frames(.002)).issue, /baja/);
assert.match(calibrate(frames(.02), frames(.03)).issue, /ruido/);
assert.match(calibrate(quiet, frames(.7)).issue, /satura/);

const intervals = new Map();
let id=0;
globalThis.window = {
  isSecureContext: true,
  setInterval(fn) { intervals.set(++id,fn); return id; },
  clearInterval(key) { intervals.delete(key); },
  clearTimeout() {},
};
const active = { currentTime: 0, state: "closed" };
let signal = 0;
const destinations = new Set();
const param = () => ({
  value: 1, cancelScheduledValues() {},
  setTargetAtTime(value) { this.value = value; },
  setValueAtTime(value) { this.value = value; },
  linearRampToValueAtTime(value) { this.value = value; },
  exponentialRampToValueAtTime(value) { this.value = value; },
});
function node(context, properties = {}) {
  const links = new Set();
  return {
    context, links, ...properties,
    connect(next) {
      if (next === context.destination) destinations.add(this);
      links.add(next);
      return next;
    },
    disconnect(next) {
      if (!next || next === context.destination) destinations.delete(this);
      if (next) assert.ok(links.delete(next));
      else links.clear();
    },
  };
}
// Feed a constant sample through the actual routing and waveshaper tables.
// The filter and compressor responses are checked separately in Web Audio.
function feed(current, sample) {
  if (current.gain && !current.frequency) sample *= current.gain.value;
  if (current.curve) {
    const x = Math.max(-1,Math.min(1,sample));
    sample = current.curve[Math.round((x + 1) * (current.curve.length - 1) / 2)];
  }
  if (!current.links) return sample;
  if (current.getFloatTimeDomainData) current.sample = sample;
  let sum = 0;
  for (const next of current.links) sum += feed(next,sample);
  return sum;
}
const clicks = [];
const emitters=[];
class Context {
  destination = {};
  get currentTime() { return active.currentTime; }
  get state() { return active.state; }
  async resume() {}
  constructor() { active.currentTime = 0; active.state = "running"; }
  async close() { active.state = "closed"; }
  createMediaStreamSource() { return node(this); }
  createBuffer() { return {getChannelData:()=>new Float32Array(8000)}; }
  createBufferSource() { return node(this,{start(){emitters.push(this);},stop(){}}); }
  createWaveShaper() { return node(this); }
  createBiquadFilter() { return node(this, { frequency:param(), gain:param(), Q:param() }); }
  createDynamicsCompressor() {
    return node(this, { attack:param(), release:param(), knee:param(), threshold:param(), ratio:param() });
  }
  createAnalyser() { return node(this, { getFloatTimeDomainData(data) { data.fill(this.sample ?? signal); } }); }
  createOscillator() {
    return node(this,{
      frequency:param(), stop() {},
      start(time) {
        emitters.push(this);
        clicks.push([+(time.toFixed(3)),this.frequency.value]);
      },
    });
  }
  createGain() { return node(this, { gain:param() }); }
}
globalThis.AudioContext = Context;
const bus=createAudioBus();
const reports=[], warnings=[];
const player=createPlayer(bus, state => reports.push(state), msg => warnings.push(msg));
await player.metronome(60);
function advance(time) {
  active.currentTime = time;
  for (const tick of intervals.values()) tick();
}
advance(.03);
player.tempo(80);
for (const t of [1.03,1.78,2.53,3.28]) advance(t);
assert.deepEqual(clicks, [[.025,1350],[1.025,820],[1.775,820],[2.525,820],[3.275,1350]]);
player.stop();
assert.equal(active.state,"closed");
assert.equal(intervals.size,0);
delete globalThis.AudioContext;
await player.metronome(60);
assert.match(warnings.at(-1),/pulso visual/);
await new Promise(resolve => setTimeout(resolve, 35));
for (const tick of intervals.values()) tick();
assert.equal(reports.at(-1).event.beat,0);
player.stop();
globalThis.AudioContext=Context;

const api=new EventTarget();
const tracks=[];
let options=["usb","mic"];
api.enumerateDevices=async () => options.map(deviceId => ({kind:"audioinput", deviceId, label:deviceId}));
let response;
function stream(deviceId) {
  const track = Object.assign(new EventTarget(), {
    readyState:"live", getSettings: () => ({deviceId}), stop() { this.readyState="ended"; },
  });
  tracks.push(track);
  return {getTracks:()=>[track],getAudioTracks:()=>[track]};
}
api.getUserMedia=async request=>{
  assert.equal(request.video,false);
  const target=request.audio.deviceId.exact;
  return target==="usb" && response ? response : stream(target);
};
Object.defineProperty(navigator,"mediaDevices",{configurable:true,value:api});
const input=createInput(bus);
await input.connect();
assert.equal(input.snapshot().status,"choosing");
let release;
response=new Promise(resolve=>{release=resolve;});
const stale=input.connect("usb");
await input.connect("mic");
const late=stream("usb");
release(late);
await stale;
assert.equal(late.getTracks()[0].readyState,"ended");
assert.equal(input.snapshot().selected,"mic");
assert.equal(input.snapshot().monitoring,false);
input.enable("direct");
await player.metronome(60);
player.stop();
assert.ok(input.analysis());
assert.equal(active.state,"running");
response=null;
await input.connect("usb");
assert.equal(tracks[0].readyState,"ended");
assert.equal(input.snapshot().monitoring,false);
assert.equal(destinations.size,0);
input.calibrate();
advance(2);
assert.equal(input.snapshot().status,"notes");
signal = .01;
for (const time of [3,4,5,6,7]) advance(time);
assert.equal(input.snapshot().status,"ready");
assert.equal(destinations.size,0);
input.enable("direct");
const original = input.analysis();
const monitored = sample => feed(original.source, sample);
assert.ok(Math.abs(monitored(.01) - 16 * .15 * .01) < .001);
input.adjust("volume",50);
assert.ok(Math.abs(monitored(.01) - .08) < .001);
input.adjust("extraDb",12);
assert.ok(Math.abs(monitored(.01) - .08 * 10 ** .6) < .001);
assert.ok(monitored(.03) > .8 && monitored(.03) < .96);
assert.ok(monitored(-1) >= -1);
input.mute();
assert.equal(destinations.size,0);
assert.equal(input.snapshot().extraDb,0);
monitored(signal);
advance(8);
assert.ok(Math.abs(input.analysis().level.rms - signal) < 1e-6);
assert.equal(input.snapshot().output.rms,0);
input.enable("clean");
assert.equal(input.snapshot().volume,15);
input.adjust("gain",99);
input.adjust("volume",101);
assert.equal(input.snapshot().gain,18);
assert.equal(input.snapshot().volume,100);
assert.ok(monitored(.02) <= 1);
advance(8.1);
assert.ok(input.snapshot().overloaded && !input.snapshot().clipped);
input.adjust("gain",-99);
input.adjust("volume",0);
assert.equal(input.snapshot().gain,-12);
assert.equal(monitored(-1),0);
advance(9.2);
assert.ok(!input.snapshot().overloaded && input.snapshot().clipped);
input.reset();
assert.equal(input.snapshot().monitoring,false);
input.enable("clean");
// The two graphs share the context and destination only. Switching amp paths
// must leave every scheduled band source connected to the same mixer.
function route(start,seen=new Set()) {
  if (seen.has(start) || !start.links) return seen;
  seen.add(start);
  for(const next of start.links) route(next,seen);
  return seen;
}
const rehearsal=freeBand("rock",4);
emitters.length=0;
await player.play({steps:bandSteps(rehearsal,range,60),bpm:60,repeat:true,countIn:false,band:rehearsal,reference:false});
advance(9.24);
const bandNodes=new Set(emitters.flatMap(source=>[...route(source)]));
assert.ok(emitters.length>6);
const bassTone=emitters.find(source=>source.type==="triangle" && source.frequency.value<60);
assert.ok(bassTone);
// Inject after the envelope. The mock applies its final ramp to zero immediately.
const bassChannel=[...[...bassTone.links][0].links][0];
assert.equal(feed(bassChannel,.25),0);
player.reference(true);
assert.ok(feed(bassChannel,.25)>0);
const beforeMix=monitored(.02);
player.volume("keys",100);
player.volume("guitar",0);
player.silenceBand(true);
assert.equal(monitored(.02),beforeMix);
assert.equal(feed(bassChannel,.25),0);
player.silenceBand(false);
for (const mode of ["drive","direct","clean"]) {
  input.selectSound(mode);
  assert.equal(input.analysis().source,original.source);
  assert.ok([...route(original.source)].every(n=>!bandNodes.has(n)));
  assert.ok(feed(bassChannel,.25)>0);
}
input.mute();
assert.equal(input.snapshot().monitoring,false);
assert.ok(feed(bassChannel,.25)>0);
assert.equal(reports.at(-1).event.index,0);
player.stop();
assert.equal(destinations.size,0);
assert.ok(emitters.every(s=>!s.links.size));
emitters.length=0;
const countStart=active.currentTime;
await player.play({steps:first,band:bandsFor(lessons[0])[0],bpm:60,repeat:false,countIn:true,
  guide:{calibration:false,tail:0,begin(){},end(){}}});
for(let i=1;i<=405;i++) advance(countStart+i/100);
assert.ok(emitters.some(s=>s.type==="triangle"));
assert.ok(!emitters.some(s=>s.type==="triangle" && s.frequency.value<60));
assert.ok(!emitters.some(s=>s.frequency?.value===pitch(4,0).hz));
player.stop();
assert.equal(destinations.size,0);
input.enable("clean");
const clean = monitored(.05);
input.selectSound("drive");
assert.ok(monitored(.05) < clean);
for (const [key,value] of Object.entries({bass:12,middle:-12,treble:6,compression:80,gain:12})) {
  input.adjust(key,value);
  monitored(signal);
  advance(active.currentTime + .1);
  const analysis = input.analysis();
  assert.equal(analysis.source,original.source);
  assert.equal(analysis.time,active.currentTime);
  assert.equal(analysis.threshold,original.threshold);
  assert.ok(Math.abs(analysis.level.rms-signal)<1e-6);
}
for (let i=0;i<10;i++) {
  input.selectSound("direct");
  assert.equal(monitored(.05),clean);
  input.selectSound("drive");
  assert.equal(destinations.size,1);
}
input.mute();
assert.equal(original.source.links.size,1);
assert.equal(destinations.size,0);
input.adjust("gain",5);
assert.equal(input.snapshot().monitoring,false);
input.reset();
for (const key of ["gain","bass","middle","treble","compression"]) assert.equal(input.snapshot()[key],0);
assert.equal(input.snapshot().sound,"clean");
input.enable("direct");
original.source.context.createBiquadFilter=()=>{throw new Error("unsupported");};
input.selectSound("drive");
assert.equal(destinations.size,0);
assert.match(input.snapshot().monitorError,/directa/);
assert.equal(input.analysis().source,original.source);
input.enable("direct");
assert.equal(monitored(.05),clean);
assert.equal(input.snapshot().monitorError,"");
input.mute();
original.source.context.createWaveShaper=()=>{throw new Error("unsupported");};
input.enable("drive");
assert.equal(destinations.size,0);
assert.equal(input.snapshot().monitoring,false);
input.enable("direct");
assert.equal(input.snapshot().directOnly,true);
input.adjust("extraDb",12);
assert.ok(Math.abs(monitored(.1)-.015)<1e-6);
input.adjust("volume",95);
input.adjust("gain",18);
await input.connect("usb");
assert.equal(destinations.size,0);
assert.equal(input.snapshot().gain,0);
assert.equal(input.snapshot().volume,15);
assert.equal(input.snapshot().monitoring,false);
input.enable("drive");
input.selectSound("clean");
console.log("Amplificador, límites, análisis independiente, cambios de modo y recuperación verificados.");
options=["mic"];
api.dispatchEvent(new Event("devicechange"));
await new Promise(resolve=>setImmediate(resolve));
assert.equal(input.snapshot().status,"error");
assert.equal(destinations.size,0);
assert.ok(tracks.every(t=>t.readyState==="ended"));
assert.equal(intervals.size,0);
await input.connect();
await input.connect("mic");
tracks.at(-1).dispatchEvent(new Event("ended"));
assert.equal(input.snapshot().status,"error");
api.getUserMedia=async ()=>{throw new DOMException("denied","NotAllowedError");};
await input.connect("mic");
assert.match(input.snapshot().error,/denegado/);
window.isSecureContext=false;
await input.connect();
assert.match(input.snapshot().error,/HTTPS/);
delete navigator.mediaDevices;
delete globalThis.window;
delete globalThis.AudioContext;
console.log("Acentos, señal, permisos, captura exclusiva, cancelación tardía y desconexión verificados.");
