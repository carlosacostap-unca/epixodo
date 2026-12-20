import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { lessons } from "../app/modules/bass/course.ts";
import { sequence, transport } from "../app/modules/bass/sequence.ts";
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
const halfSpeed = clock(sequence(lessons.at(-1), {...range, first:1,last:2}), 36, -4, true);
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
assert.equal(changed.plan.length, 1);
for (const t of [1,1.75,2.5]) changed.tick(t);
assert.deepEqual(changed.visible.map(e => e.time), [0,1,1.75,2.5]);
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
let lastGain;
let limiter;
const clicks = [];
class Context {
  get currentTime() { return active.currentTime; }
  get state() { return active.state; }
  async resume() {}
  constructor() { active.currentTime = 0; active.state = "running"; }
  async close() { active.state = "closed"; }
  createMediaStreamSource() { return { context:this, connect: next => next, disconnect() {} }; }
  createWaveShaper() {
    limiter = { connect: next => next, disconnect() {} };
    return limiter;
  }
  createAnalyser() { return { connect() {}, getFloatTimeDomainData(data) { data.fill(signal); }, disconnect() {} }; }
  createOscillator() {
    let hz;
    return {
      frequency: { setValueAtTime(value) { hz=value; } }, connect: next => next, stop() {}, disconnect() {},
      start(time) { clicks.push([+(time.toFixed(3)), hz]); },
    };
  }
  createGain() {
    const gain = {
      cancelScheduledValues() {},
      setTargetAtTime(value) { this.value = value; },
      setValueAtTime(value) { this.value = value; },
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {},
    };
    lastGain = gain;
    return { context:this, connect: next => next, disconnect() {}, gain };
  }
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
input.listen(true);
await player.metronome(60);
player.stop();
assert.ok(input.analysis());
assert.equal(active.state,"running");
response=null;
await input.connect("usb");
assert.equal(tracks[0].readyState,"ended");
assert.equal(input.snapshot().monitoring,false);
const monitorGain = lastGain;
assert.equal(monitorGain.value,0);
input.calibrate();
advance(2);
assert.equal(input.snapshot().status,"notes");
signal = .01;
for (const time of [3,4,5,6,7]) advance(time);
assert.equal(input.snapshot().status,"ready");
assert.equal(monitorGain.value,0);
input.listen(true);
function monitored(sample) {
  const x = Math.max(-1,Math.min(1,sample * monitorGain.value));
  return limiter.curve[Math.round((x + 1) * (limiter.curve.length - 1) / 2)];
}
assert.ok(Math.abs(monitored(.01) - 16 * .15 * .01) < .001);
input.listen(true, 50);
assert.ok(Math.abs(monitored(.01) - .08) < .001);
input.listen(true,50,12);
assert.ok(Math.abs(monitored(.01) - .08 * 10 ** .6) < .001);
assert.ok(monitored(.03) > .8 && monitored(.03) < .96);
assert.ok(monitored(-1) >= -1);
input.listen(false);
assert.equal(monitorGain.value,0);
assert.equal(input.snapshot().extraDb,0);
advance(8);
assert.ok(Math.abs(input.analysis().level.rms - signal) < 1e-6);
assert.equal(input.snapshot().output.rms,0);
options=["mic"];
api.dispatchEvent(new Event("devicechange"));
await new Promise(resolve=>setImmediate(resolve));
assert.equal(input.snapshot().status,"error");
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
