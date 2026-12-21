import { lessonVersion } from "../course";
import { sequence } from "../sequence";
import { createVoices, initialMix, loadSamples } from "../sounds";
import { maxSeconds, type Passage, type Take } from "./capture";

export type Track = {take:Take; example:boolean};

export function compatible(a?:Passage,b?:Passage) {
  return !!a && !!b && a.id===b.id && a.version===b.version && a.bpm===b.bpm &&
    a.first===b.first && a.last===b.last && [a.offset,b.offset].every(n=>Number.isFinite(n) && n>=0);
}

export function seekPoint(from:Track,to:Track,time:number,length:number) {
  if (from.take.id===to.take.id && from.example===to.example) return Math.min(time,length);
  const a = from.take.passage, b = to.take.passage;
  if (!a || !b || !compatible(a,b)) return 0;
  return Math.min(length,Math.max(0,time-(from.example ? 0 : a.offset)+(to.example ? 0 : b.offset)));
}

export function peaks(samples:Float32Array, count=360) {
  const pairs:number[][] = [];
  for (let i=0;i<count;i++) {
    const start = Math.floor(i*samples.length/count);
    const end = Math.floor((i+1)*samples.length/count);
    let min=0, max=0;
    for (let j=start;j<end;j++) {
      min = Math.min(min,samples[j]);
      max = Math.max(max,samples[j]);
    }
    pairs.push([min,max]);
  }
  return pairs;
}

export function label(take:Take) {
  const p = take.passage;
  const lesson = p && lessonVersion(p.id,p.version);
  const route = take.processed ? "Amplificada" : "Limpia";
  const bars = p && (p.first===p.last ? "Compás "+(p.first+1) : "Compases "+(p.first+1)+"–"+(p.last+1));
  return p && lesson ? route+" · "+lesson.title+" · "+bars+" · "+p.bpm+" BPM" : route+" · Libre";
}

function readAudio(blob:Blob,signal:AbortSignal) {
  return new Promise<ArrayBuffer>((resolve,reject)=>{
    signal.throwIfAborted();
    const reader = new FileReader();
    const cancel = ()=>reader.abort();
    signal.addEventListener("abort",cancel,{once:true});
    reader.onloadend = ()=>signal.removeEventListener("abort",cancel);
    reader.onabort = ()=>reject(signal.reason);
    reader.onerror = ()=>reject(reader.error);
    reader.onload = ()=>resolve(reader.result as ArrayBuffer);
    reader.readAsArrayBuffer(blob);
  });
}

// Render the isolated lesson line once so the same playback head can start
// anywhere in the example, including the middle of a sustained note.
export async function decode(track:Track,signal:AbortSignal) {
  const rate = 24000;
  if (!track.example) {
    const bytes = await readAudio(track.take.audio,signal);
    signal.throwIfAborted();
    const context = new OfflineAudioContext(1,1,rate);
    return context.decodeAudioData(bytes);
  }
  const p = track.take.passage;
  const lesson = p && lessonVersion(p.id,p.version);
  if (!p || !lesson) throw Error("Referencia ausente");
  const duration = Math.min(maxSeconds,(p.last-p.first+1)*240/p.bpm);
  const offline = new OfflineAudioContext(1,Math.ceil(duration*rate),rate);
  const steps = sequence(lesson,{...p,countIn:false,repeat:false});
  const notes = steps.flatMap(s=>s.note && !s.note.hold ? [s.note] : []);
  await loadSamples(offline,notes,"clean",signal);
  signal.throwIfAborted();
  const voices = createVoices(offline,initialMix);
  let time = 0;
  for (const step of steps) {
    if (time>=duration) break;
    const seconds = step.beats*60/p.bpm;
    if (step.note && !step.note.hold) voices.bass(step.note,"clean",time,seconds*(step.note.span ?? 1));
    time += seconds;
  }
  return offline.startRendering();
}
