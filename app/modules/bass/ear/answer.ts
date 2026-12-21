import { attacks } from "../evaluation";
import type { Observation } from "../tracker";
import { pulse, type Question } from "./music";

export function rhythm(times:number[]) {
  const mask = Array<number>(8).fill(0);
  for (const time of times) {
    const cell = Math.round(2*time/pulse);
    if (cell<0 || cell>=8 || mask[cell]) return;
    mask[cell] = 1;
  }
  return times.length ? mask : undefined;
}

export function readAnswer(q:Question,frames:Observation[],start:number,end:number,delay:number|null) {
  const timed = q.mode==="rhythm";
  if (timed && (delay===null || !Number.isFinite(delay) || Math.abs(delay)>500)) return;
  const shift = timed ? (delay ?? 0)/1000 : 0;
  const inside = (onset:number)=>onset>=start+shift-(timed ? pulse/4 : 0) && onset<end+shift;
  const hits = attacks(frames).filter(hit=>inside(hit.time));
  if (!hits.length) return;
  // A tracker emits unstable frames while locking onto the same pluck.
  // Penalizing these would count normal attacks as missing notes.
  const resolved = new Set(hits.map(h=>h.time));
  if (frames.some(f=>f.at>=start && f.at<=end+shift &&
    ((f.status==="unstable" && f.onset===undefined) ||
      (f.onset!==undefined && inside(f.onset) && !resolved.has(f.onset) && f.at-f.onset>=.04)))) return;
  if (timed) return rhythm(hits.map(h=>h.time-start-shift));
  const notes = hits.map(hit=>69+12*Math.log2(hit.hz/440));
  if (notes.some(n=>!Number.isFinite(n) || n<27.6 || n>55.4 || Math.abs(Math.round(n)-n)>.4)) return;
  const midi = notes.map(n=>Math.round(n));
  if (q.mode==="roots") return [midi[0]%12];
  return q.mode==="phrases" ? midi : midi.slice(0,1);
}
