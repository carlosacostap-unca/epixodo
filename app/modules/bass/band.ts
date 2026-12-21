import type { Lesson } from "./course";
import type { ScheduledStep, Segment, Step } from "./sequence";

export const keys = ["Do", "Do♯", "Re", "Mi♭", "Mi", "Fa", "Fa♯", "Sol", "La♭", "La", "Si♭", "Si"];
export const chordRoots = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const tones = {
  "":[0,4,7], m:[0,3,7], "7":[0,4,7,10], m7:[0,3,7,10], "6":[0,4,7,9],
  maj7:[0,4,7,11], sus2:[0,2,7], sus4:[0,5,7], add9:[0,4,7,14], "sus4(add9)":[0,5,7,14],
};
type Quality = keyof typeof tones;
type Part = "kick" | "snare" | "hat" | "guitar" | "keys" | "bass";
type Pattern = Record<Part,string>;
type Groove = { title:string; key:number; chords:string; hint:string; pattern:Pattern };

// Original four-beat grooves. Each group is a beat, each cell a sixteenth.
// X/x = strong/soft, digits = chord degrees, - = extend, . = rest.
// Chords are semitone offsets from the tonic followed by their quality.
export const grooves = {
  rock: {
    title:"Rock", key:4, chords:"0m 8 3 10", hint:"Apoyá la raíz con el bombo y mantené parejas las corcheas.",
    pattern:{
      kick:"X... ..x. X.x. ....", snare:".... X... .... X...", hat:"X.x. x.x. X.x. x.x.",
      guitar:"X-x. x.x. X-x. x.X.", keys:"X--- .... x--- ....", bass:"1-1. 1-5. 8-5. 1-5.",
    },
  },
  blues: {
    title:"Blues", key:4, chords:"07 07 07 07 57 57 07 07 77 57 07 77", hint:"Seguí la rueda de doce compases. Probá una negra en cada clic.",
    pattern:{
      kick:"X... ...x X... ....", snare:".... X... .... X..x", hat:"X..x x..x X..x x..x",
      guitar:"X-.x ..x. X-.x ..x.", keys:".... x--- .... X---", bass:"1--- 3--- 5--- 7---",
    },
  },
  pop: {
    title:"Pop", key:0, chords:"0 7 9m 5", hint:"Dejá sonar la raíz y contestá con la quinta antes del cambio.",
    pattern:{
      kick:"X... ..x. ..X. ....", snare:".... X... .... X...", hat:"x.x. ..X. x.x. ..X.",
      guitar:"X--- ..x- x-x. ..x-", keys:"X--- x--- ..X- x---", bass:"1--- ..5- 8--- 5-..",
    },
  },
  funk: {
    title:"Funk", key:9, chords:"0m7 57 0m7 77", hint:"Marcá el uno y cortá las notas para dejar espacio a la guitarra.",
    pattern:{
      kick:"X..x .... X..x ..x.", snare:".... X..x .... X...", hat:"X.xx x.x. X.xx x.xx",
      guitar:"..x. .X.x ..x. x..X", keys:"X-.. ..x. ...X ....", bass:"1..1 ..8. 1..5 ..8.",
    },
  },
  reggae: {
    title:"Reggae", key:9, chords:"0m 5m 0m 77", hint:"Dejá libre el uno. Escuchá la guitarra entre clics y apoyá el tres.",
    pattern:{
      kick:".... .... X... ....", snare:".... .... X... ...x", hat:"..x. x.X. ..x. x.X.",
      guitar:"..X. ..X. ..X. ..X.", keys:".x.x .x.. .x.x .x..", bass:".... 1--- 5--- 1-..",
    },
  },
} satisfies Record<string,Groove>;
export type Style = keyof typeof grooves;
export const styles = Object.keys(grooves) as Style[];

type Hit = { part:Part; at:number; length:number; accent:boolean; degree:number };
export type BandHit = Hit & { notes:number[] };
export type BandBar = { chord:string; root:number; intervals:number[]; hits:BandHit[] };
export type Band = { style:Style; key:number; bars:BandBar[]; free:boolean };

export function parseGroove(pattern: Pattern): Hit[] {
  const hits: Hit[] = [];
  for (const part of ["kick","snare","hat","guitar","keys","bass"] as const) {
    const beats = pattern[part].split(" ");
    if (beats.length !== 4) throw Error("Se esperan cuatro pulsos en " + part);
    beats.forEach((beat,index) => {
      if (beat.length !== 4) throw Error("Pulso incompleto en " + part);
      let previous: Hit | undefined;
      for (const [cell,token] of [...beat].entries()) {
        if (token === ".") previous = undefined;
        else if (token === "-" && previous) previous.length++;
        else {
          if (!(part === "bass" ? "13578" : "xX").includes(token)) throw Error("Ataque inválido en " + part);
          previous = { part, at:4*index+cell, length:1, accent:token === "X" || token === "1",
            degree:part === "bass" ? Number(token) : 0 };
          hits.push(previous);
        }
      }
    });
  }
  return hits.sort((a,b)=>a.at-b.at);
}

const patterns = new Map(styles.map(style=>[style,parseGroove(grooves[style].pattern)]));
const register = (root:number, low:number) => low + (root - low % 12 + 12) % 12;

function voice(hit: Hit, root: number, intervals: number[]) {
  if (hit.part === "bass") {
    const offset = hit.degree === 8 ? 12 : intervals[(hit.degree-1)/2];
    if (offset === undefined) throw Error("Grado ausente del acorde");
    return [register(root,28)+offset];
  }
  if (hit.part === "guitar") return intervals.slice(0,3).map(n=>register(root,43)+n);
  if (hit.part === "keys") {
    // The upper chord tone supplies the seventh or extension without doubling the guitar.
    return [intervals[1], intervals[2], intervals[3] ?? 12].map(n=>register(root,55)+n);
  }
  return [];
}

function arrange(style:Style, key:number, chords:string, free:boolean): Band {
  const pattern = patterns.get(style);
  if (!pattern || !Number.isInteger(key) || !keys[key]) throw Error("Base o tonalidad inválida");
  const bars = chords.split(" ").map(code=>{
    const match = /^(10|11|[0-9])(.*)$/.exec(code);
    if (!match || !Object.hasOwn(tones,match[2])) throw Error("Acorde inválido " + code);
    const root = (key + Number(match[1])) % 12;
    const intervals = tones[match[2] as Quality];
    const hits = pattern.filter(hit=>free || hit.part !== "bass").map(hit=>({
      ...hit, notes:voice(hit,root,intervals),
    }));
    return { chord:chordRoots[root]+match[2], root, intervals, hits };
  });
  return {style,key,bars,free};
}

export function freeBand(style:Style, key:number) {
  if (!patterns.has(style)) throw Error("Base desconocida");
  return arrange(style,key,grooves[style].chords,true);
}

// Each published lesson version has an explicit chart. The original exercise
// supplies the only bass line in lesson mode, including during bar review.
const links = new Map<string,Band[]>();
function link(ids:string[], version:number, style:Style, key:number, chart:string) {
  const band = arrange(style,key,chart,false);
  for (const id of ids) {
    const ref = id+"@"+version;
    links.set(ref,[...(links.get(ref) ?? []),band]);
  }
}
link(["primer-pulso","traste","dieciseis"],1,"rock",4,"0m");
link(["primer-pulso"],1,"pop",4,"0m");
link(["alternar","apagar"],1,"pop",9,"0m");
link(["cuatro"],1,"rock",9,"0m");
link(["espacio","corcheas","motivo"],1,"pop",9,"0m 0m");
link(["mapa"],1,"funk",9,"0m7 0m7");
link(["cruzar"],1,"reggae",2,"0sus4(add9) 0sus4(add9)");
link(["quinta"],1,"rock",4,"0m 0m");
link(["linea"],1,"pop",9,"0m7 0m 7m 10add9");
link(["dedos-parejos"],1,"rock",4,"0m 5m");
link(["negras"],1,"rock",4,"0m 0m");
link(["raices","dos-apoyos","pulso-octava","triangulo","tercera-color","arpegios","camino-estrofa"],1,"rock",4,"0m 8 3 10");
link(["raices","dos-apoyos","triangulo","arpegios"],1,"pop",4,"0m 8 3 10");
link(["puerto"],1,"rock",4,"0m 8 3 10 0m 8 3 10");
link(["camino-estribillo"],1,"rock",4,"8 3 10 0m");
link(["camino-puente"],1,"rock",4,"5m 8 10 0m");
link(["camino-de-sal"],1,"rock",4,"0m 8 3 10 8 3 10 0m 5m 8 10 0m");
link(["rock-motor"],1,"rock",4,"0m 5sus2");
link(["rock-corte"],1,"rock",7,"0 5maj7");
link(["blues-seis"],1,"blues",4,"06 56");
link(["blues-siete"],1,"blues",9,"07 07 57 07");
link(["pop-aire"],1,"pop",0,"06 5add9");
link(["pop-impulso"],1,"pop",0,"06 5maj7 5add9 7");
link(["funk-huecos"],1,"funk",4,"0m7");
link(["funk-octava"],1,"funk",9,"0m7 0m7");
link(["reggae-tres"],1,"reggae",9,"0m 5m");
link(["reggae-isla"],1,"reggae",0,"06 5maj7 5add9 7sus4");

export function bandsFor(lesson:Lesson) {
  const compatible = (note:number, bar:BandBar) =>
    bar.intervals.some(interval=>(bar.root + interval) % 12 === note % 12);
  return (links.get(lesson.id+"@"+lesson.version) ?? []).filter(band=>
    band.bars.length === lesson.bars.length && lesson.bars.every((notes,i)=>
      notes.every(n=>{
        if (!n) return true;
        const open = 28 + (4-n.string)*5;
        return compatible(open+n.fret,band.bars[i]) &&
          (n.target === undefined || compatible(open+n.target,band.bars[i]));
      })));
}

export function bandError(band:Band, range:Pick<Segment,"first"|"last">, bpm:number) {
  if (!Number.isInteger(bpm) || bpm < 40 || bpm > 200) return "Elegí un tempo entero entre 40 y 200 BPM.";
  const {first,last} = range;
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || first > last || last >= band.bars.length)
    return "Elegí compases del 1 al " + band.bars.length + ". El inicio debe ser anterior o igual al final.";
}

export function bandSteps(band:Band, range:Segment, bpm:number): Step[] {
  const error = bandError(band,range,bpm);
  if (error) throw Error(error);
  return band.bars.slice(range.first,range.last+1).flatMap((_,i)=>
    [0,1,2,3].map(beat=>({bar:i+range.first, column:beat, beat, beats:1, note:null})));
}

export function bandEvents(band:Band, event:ScheduledStep) {
  if (event.bar < 0) return [];
  const start = event.beat*4;
  const seconds = event.duration / (event.beats*4);
  return band.bars[event.bar].hits
    .filter(hit=>hit.at >= start && hit.at < start + event.beats*4)
    .map(hit=>({...hit, time:event.time + (hit.at-start)*seconds, duration:hit.length*seconds}));
}
