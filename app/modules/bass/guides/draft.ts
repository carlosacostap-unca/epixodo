import { GuideError, parseChord, validateGuide, type Guide, type Section } from "./guide";

export type Mark = { start:string; end:string; chord:string|null };
export type Part = {id:string; name:string; start:string; end:string; segments:Mark[]};
export type Draft = Omit<Guide,"sections"> & {sections:Part[]};

export function ms(text:string) {
  const match = /^(?:(\d+):([0-5]\d)|(\d+))(?:[.,](\d{1,3}))?$/.exec(text.trim());
  if (!match) return NaN;
  const whole = match[3] ?? (+match[1]*60 + +match[2]);
  const value = Number(whole)*1000 + Number((match[4] ?? "").padEnd(3,"0"));
  return Number.isSafeInteger(value) ? value : NaN;
}
export function time(value:number) {
  const minutes = Math.floor(value/60000);
  const seconds = Math.floor(value/1000)%60;
  const fraction = value%1000;
  return String(minutes).padStart(2,"0")+":"+String(seconds).padStart(2,"0")+
    (fraction ? "."+String(fraction).padStart(3,"0") : "");
}

export function emptyPart(start="00:00", name="Canción"):Part {
  return {id:crypto.randomUUID(),name,start,end:"",segments:[]};
}
export function draftOf(guide?:Guide, videoId:string|null=null):Draft {
  if (!guide) return {format:"bass-chord-guide",version:1,title:"",source:"",videoId,sections:[emptyPart()]};
  return {...guide,sections:guide.sections.map(part=>({
    ...part,start:time(part.start),end:time(part.end),
    segments:part.segments.map(s=>({...s,start:time(s.start),end:time(s.end)})),
  }))};
}

export function sectionOf(part:Part):Section {
  return {...part,start:ms(part.start),end:ms(part.end),
    segments:part.segments.map(s=>({...s,start:ms(s.start),end:ms(s.end)}))};
}

export function finishDraft(draft:Draft) {
  return validateGuide({...draft,sections:draft.sections.map(sectionOf)});
}

// Only an open mark follows the next tap. A closed mark can leave a gap.
export function stamp(part:Part, at:number, chord?:string|null):Part {
  const segments = part.segments.slice();
  const last = segments.at(-1);
  if (!Number.isSafeInteger(at) || at<0 || !(at>=ms(part.start)))
    throw new GuideError("Ingresá un tiempo válido a partir del inicio de la sección.");
  if (last && !(last.end ? at>=ms(last.end) : at>ms(last.start)))
    throw new GuideError("Avanzá más allá de la última marca o corregí sus tiempos.");
  if (last && !last.end) segments[segments.length-1] = {...last,end:time(at)};
  if (chord===undefined) {
    if (at===ms(part.start)) throw new GuideError("El final debe ser posterior al inicio.");
    return {...part,end:time(at),segments};
  }
  const parsed = chord===null ? null : parseChord(chord);
  if (chord!==null && !parsed) throw new GuideError("Elegí un acorde mayor o menor.");
  segments.push({start:time(at),end:"",chord:parsed?.symbol ?? null});
  return {...part,segments};
}

export function editMark(part:Part, index:number, patch:Partial<Mark>):Part {
  const segments = part.segments.slice();
  const mark = segments[index], prev = segments[index-1];
  // The start of a contiguous mark is the shared boundary. Editing the
  // previous end separately lets the author insert an unmarked interval.
  if (patch.start!==undefined && prev && (prev.end===mark.start || ms(prev.end)===ms(mark.start))) {
    segments[index-1] = {...prev,end:patch.start};
  }
  segments[index] = {...mark,...patch};
  return {...part,segments};
}

export function splitMark(part:Part,index:number):Part {
  const mark = part.segments[index];
  const start = ms(mark.start), end = ms(mark.end);
  if (!(end-start>=2)) throw new GuideError("Para dividir, indicá un tramo de al menos 2 ms.");
  const middle = time(start+Math.floor((end-start)/2));
  const segments = part.segments.slice();
  segments.splice(index,1,{...mark,end:middle},{...mark,start:middle});
  return {...part,segments};
}

export function preview(section:Section) {
  const pieces:{start:number;end:number;chord:string|null|undefined}[] = [];
  let cursor = section.start;
  for (const segment of section.segments) {
    if (cursor<segment.start) pieces.push({start:cursor,end:segment.start,chord:undefined});
    pieces.push(segment);
    cursor = segment.end;
  }
  if (cursor<section.end) pieces.push({start:cursor,end:section.end,chord:undefined});
  return pieces;
}
