import { noteAt } from "../practice";

export const modes = {
  notes:["Notas","Identificá una altura y su octava."],
  intervals:["Intervalos","Medí la distancia entre dos notas."],
  rhythm:["Ritmos","Repetí los ataques de un compás."],
  roots:["Fundamentales","Encontrá la raíz de una tríada."],
  phrases:["Frases","Devolvé una melodía en el mismo orden."],
};
export type Mode = keyof typeof modes;
export const levels = ["Inicio","En progreso","Desafío"];
export const pulse = .8; // 75 BPM, two cells per beat
export const openStrings = [28,33,38,43];
const names = ["Unísono","Segunda menor","Segunda mayor","Tercera menor","Tercera mayor",
  "Cuarta justa","Tritono","Quinta justa","Sexta menor","Sexta mayor","Séptima menor","Séptima mayor","Octava justa"];

export type Question = {
  mode:Mode; sounds:number[]; answer:number[]; options:number[][]; hints:string[];
  prompt:string; explanation:string;
};

export function positions(midi:number) {
  return openStrings.flatMap((open,i)=>midi>=open && midi<=open+12 ? [{string:4-i,fret:midi-open}] : []);
}
export function location(string:number,fret:number) {
  return noteAt(openStrings[4-string]).name+(fret===0 ? " al aire" : ", traste "+fret);
}
export function note(midi:number) {
  return noteAt(midi).name+(Math.floor(midi/12)-1);
}
export function same(a:number[],b:number[]) {
  return a.length===b.length && a.every((n,i)=>b[i]===n);
}
export function format(q:Question,answer:number[]) {
  const n = answer[0];
  if (q.mode==="roots") return noteAt(n).name;
  if (q.mode==="intervals") {
    const d = Math.abs(n-q.sounds[0]);
    return names[d] ?? d+" semitonos";
  }
  if (q.mode==="rhythm") return answer.map((hit,i)=>hit ? (i%2 ? "y" : String(i/2+1)) : "–").join(" ");
  return answer.map(note).join(" · ");
}

export function pattern(mask:number) {
  return Array.from({length:8},(_,i)=>(mask>>(7-i))&1);
}

export function triad(root:number,minor:boolean,inversion:number) {
  const chord = [root,root+(minor ? 3 : 4),root+7];
  return [...chord.slice(inversion),...chord.slice(0,inversion).map(n=>n+12)];
}

export function round(mode:Mode,level:number,seed:number):Question[] {
  // Local PRNG keeps the order, distractors and voicings reproducible.
  function random(size:number) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return Math.floor(seed/4294967296*size);
  }
  function shuffled<T>(values:T[]) {
    const pool = [...values];
    for (let i=pool.length-1;i>0;i--) {
      const j=random(i+1);
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool;
  }
  function choices(answer:number[],others:number[][]) {
    const unique = others.filter((v,i)=>!same(v,answer) && others.findIndex(w=>same(w,v))===i);
    return shuffled([answer,...shuffled(unique).slice(0,3)]);
  }
  const pitches = level===0 ? openStrings : level===1 ? [28,30,31,33,35,36,38,40,42,43,45,47,48] :
    Array.from({length:28},(_,i)=>28+i);
  const distances = [[7,5,4,12],[2,3,4,5,7,9,12],[1,2,3,4,5,6,7,8,9,10,11,12]][level];
  const masks = [[170,162,138,168,136,202,178],[202,178,166,154,169,86,106],[109,181,219,117,155,214,91,237]][level];
  const roots = [[33,28,31,36,38],[33,28,30,31,35,36,38],[28,29,30,31,32,33,34,35,36,37,38,39]][level];
  const series = shuffled(mode==="rhythm" ? masks : mode==="intervals" ? distances : mode==="roots" ? roots : pitches);
  return Array.from({length:5},(_,i):Question=>{
    const target = series[i] ?? series[random(series.length-1)];
    if (mode==="notes") {
      const where = positions(target).at(-1)!;
      const delta = target-33;
      return {mode,sounds:[target],answer:[target],options:choices([target],pitches.map(n=>[n])),
        prompt:"¿Qué nota escuchaste?",
        hints:[delta===0 ? "Suena igual que la referencia." : "Es más "+(delta>0 ? "aguda" : "grave")+" que La1.",
          "Probá en la cuerda "+where.string+", "+(where.fret ? "traste "+where.fret : "al aire")+"."],
        explanation:note(target)+" se toca en "+positions(target).map(p=>location(p.string,p.fret)).join(" o en ")+". Cada traste suma un semitono."};
    }
    if (mode==="intervals") {
      const direction = level && (i%2===1) ? -1 : 1;
      const start = !level ? 28 : (direction===1 ? 28 : 40)+random(16);
      const end = start+direction*target;
      return {mode,sounds:[start,end],answer:[end],options:choices([end],distances.map(d=>[start+direction*d])),
        prompt:"¿Qué intervalo separa las dos notas?",
        hints:["Desde "+note(start)+" la melodía "+(direction>0 ? "sube." : "baja."),"Contá "+target+" trastes desde la primera nota."],
        explanation:"De "+note(start)+" a "+note(end)+(target===1 ? " hay un semitono." : " hay "+target+" semitonos.")+
          (target===6 ? " Es un " : " Es una ")+names[target].toLowerCase()+
          (direction>0 ? " ascendente." : " descendente.")};
    }
    if (mode==="rhythm") {
      const answer = pattern(target);
      return {mode,sounds:answer,answer,options:choices(answer,masks.map(pattern)),
        prompt:"¿En qué momentos suena el bajo?",
        hints:["Contá "+answer.filter(Boolean).length+" ataques.","El primer ataque cae en "+beatName(answer.indexOf(1))+"."],
        explanation:"Cada par ocupa un pulso. Tocá en "+answer.flatMap((hit,j)=>hit ? [beatName(j)] : []).join(", ")+". Los guiones son silencios."};
    }
    if (mode==="roots") {
      const minor = level>0 && i%2===1;
      const inversion = level===0 ? 0 : level===1 ? i%2 : i%3;
      const sounds = triad(target,minor,inversion);
      const answer = [target%12];
      const others = shuffled(roots.map(n=>n%12).filter(n=>!sounds.some(p=>p%12===n)));
      const options = shuffled([...sounds.map(n=>[n%12]),[others[0]]]);
      return {mode,sounds,answer,options,prompt:"¿Cuál es la fundamental del acorde?",
        hints:[minor ? "Es una tríada menor." : "Es una tríada mayor.",
          inversion ? "Está invertida. La nota más grave no es la fundamental." : "La fundamental está abajo."],
        explanation:"La tríada de "+noteAt(target).name+(minor ? " menor" : " mayor")+" contiene "+sounds.map(note).join(", ")+
          ". La fundamental da nombre al acorde. "+note(sounds[0])+" es la nota más grave"+
          (inversion ? (inversion===1 ? " por la primera inversión." : " por la segunda inversión.") : " y coincide con la fundamental.")};
    }
    const length = level+2+(i%2);
    const melody = [target];
    while (melody.length<length) {
      const last = melody.at(-1)!;
      const near = pitches.filter(n=>n!==last && Math.abs(n-last)<=7);
      melody.push(near[random(near.length)]);
    }
    const variants = melody.flatMap((_,j)=>pitches.map(n=>melody.map((pitch,k)=>k===j ? n : pitch)));
    return {mode,sounds:melody,answer:melody,options:choices(melody,variants),
      prompt:"¿Podés devolver la frase de "+length+" notas?",
      hints:["La primera nota es "+note(target)+".", "Desde ahí "+melody.slice(1).map((n,j)=>n>melody[j] ? "subí" : "bajá").join(", ")+"."],
      explanation:"Seguí la secuencia "+melody.map(note).join(" → ")+". Apagá cada nota antes de atacar la siguiente."};
  });
}

export function beatName(i:number) {
  return (i%2 ? "la «y» de " : "el pulso ")+(Math.floor(i/2)+1);
}
