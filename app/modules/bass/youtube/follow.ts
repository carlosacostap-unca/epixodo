import { parseChord, type Guide } from "../guides/guide";
import { preview } from "../guides/draft";
import type { Position } from "../course";
import type { VideoSnapshot } from "./player";

export type Cue = {
  start:number; end:number; section:string;
  chord?:ReturnType<typeof parseChord>;
  note?:Position;
};

export function score(guide:Guide, video:string|null):Cue[] {
  if (!video || video!==guide.videoId) return [];
  const cues:Cue[] = [];
  let cursor = 0;
  for (const section of guide.sections) {
    if (section.start>cursor) cues.push({start:cursor,end:section.start,section:""});
    for (const {start,end,chord:symbol} of preview(section)) {
      const chord = typeof symbol==="string" ? parseChord(symbol) : symbol;
      // The lowest E is pitch class 4. Every fifth fret is the next open string.
      const offset = chord ? (chord.root+12-4)%12 : 0;
      const note = chord ? {string:4-Math.floor(offset/5),fret:offset%5} : undefined;
      cues.push({start,end,section:section.name,chord,note});
    }
    cursor = section.end;
  }
  return cues;
}

export function cueIndex(cues:Cue[], ms:number) {
  let lo = 0, hi = cues.length;
  while (lo<hi) {
    const mid = Math.floor((lo+hi)/2);
    if (ms<cues[mid].end) hi=mid;
    else lo=mid+1;
  }
  return lo;
}

export function cursor(sample:VideoSnapshot, now:number, offset=0) {
  const elapsed = sample.state==="playing" ? Math.min(200,Math.max(0,now-sample.at)) : 0;
  const position = (sample.frozenSeconds ?? sample.seconds)*1000;
  return Math.max(0,position + elapsed*sample.rate + Math.max(-1000,Math.min(1000,offset)));
}

export type Range = {start:number; end:number};
export function limits({start,end}:Range, maximum:number) {
  if (!(start>=0 && start<end)) return "Ingresá tiempos válidos. B debe ser posterior a A.";
  if (!(end<=maximum)) return "El tramo supera la duración disponible.";
  return "";
}

export type Loop = Range & {
  repeat:boolean;
  phase:"seeking"|"before"|"inside";
  since:number;
  last:VideoSnapshot;
};

export function begin(range:Range, repeat:boolean, sample:VideoSnapshot, now:number):Loop {
  return {start:range.start,end:range.end,repeat,phase:"seeking",since:now,last:sample};
}

type Step = {loop?:Loop; seek?:boolean; notice?:string};
export function follow(loop:Loop, sample:VideoSnapshot, now:number):Step {
  const {start,end,phase,last} = loop;
  if (last.session!==sample.session || last.video!==sample.video || !sample.canSeek || end>Math.round(sample.duration*1000))
    return {notice:"El video cambió o el tramo ya no está disponible."};
  if (phase==="seeking" && now-loop.since>=5000)
    return {notice:"YouTube no confirmó el salto. Probá con otro tramo."};
  if (sample===last || sample.state==="buffering" || sample.state==="loading") return {loop};

  const position = sample.seconds*1000;
  const previous = last.seconds*1000;
  const outside = {notice:"Saliste del tramo. Se canceló la repetición."};
  if (phase==="seeking") {
    // Ignore stale reports from B until the player confirms a new position.
    if (position>=end || (position===previous && position!==start)) return {loop};
    if (position<start) return {loop:{...loop,phase:"before",last:sample}};
    const late = position>start+100*sample.rate;
    return {loop:loop.repeat ? {...loop,phase:"inside",last:sample} : undefined,
      notice:late ? "Vuelta incompleta. El salto perdió el inicio del tramo." : undefined};
  }

  const expected = previous + (last.state==="playing" ? (sample.at-last.at)*last.rate : 0);
  const jump = Math.abs(position-expected)>300;
  if (position<start) {
    if (phase==="inside" || jump) return outside;
    return {loop:{...loop,last:sample}};
  }
  if (position>=end) {
    if (jump || !loop.repeat || last.state!=="playing" || sample.state==="paused") return outside;
    return {loop:begin(loop,true,sample,now),seek:true};
  }
  return {loop:loop.repeat ? {...loop,phase:"inside",last:sample} : undefined};
}
