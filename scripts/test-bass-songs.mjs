import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {originals} from "../app/modules/bass/songs/catalog.ts";
import {arrangeSong,decodeSong,matches,maxSongBytes,serializeSong,transition,validateSong} from "../app/modules/bass/songs/score.ts";
import {sequence,transport} from "../app/modules/bass/sequence.ts";
import {lessons} from "../app/modules/bass/course.ts";
import {duplicate,DuplicateSong,itemsFor,planChange,ratingKey} from "../app/modules/bass/songs/library.ts";

const bytes = text=>new TextEncoder().encode(text).buffer;
const template=decodeSong(readFileSync(new URL("../public/bass/plantilla.json",import.meta.url)));
const [a,b]=template.sections;
assert.equal(originals.length,3);
assert.deepEqual(originals.map(p=>p.song.difficulty),["inicial","media","avanzada"]);
for (const {id,song,personal} of originals) {
  assert.equal(personal,false);
  assert.ok(!lessons.some(l=>l.id===id));
  const score=arrangeSong(song);
  const seq=sequence(score,{first:0,last:score.bars.length-1});
  assert.equal(seq.reduce((beats,step)=>beats+step.beats,0),4*score.bars.length);
  assert.deepEqual(score.appearances.map(p=>p.id),song.order);
  assert.deepEqual(decodeSong(bytes(serializeSong(song))),song);
}
assert.deepEqual(decodeSong(bytes(serializeSong(template))),template);
assert.deepEqual(arrangeSong(template).bars[0],[{string:4,fret:0},null,{string:3,fret:0},null]);
const ok=serializeSong({...template,title:"A"});
assert.deepEqual(decodeSong(bytes(ok.padEnd(maxSongBytes))),JSON.parse(ok));
assert.throws(()=>decodeSong(bytes(ok.padEnd(maxSongBytes+1))),/256 KiB/);
assert.throws(()=>decodeSong(new Uint8Array([255])),/UTF-8/);
assert.throws(()=>decodeSong(bytes("{")),/JSON/);
assert.equal(arrangeSong(validateSong({...template,order:Array(256).fill("a")})).bars.length,256);
for (const [change,error] of [
  [{sections:[{...a,bars:[...a.bars,...a.bars]},b],order:Array(129).fill("a")},/256 compases/],
  [{sections:[a,a,b]},/repetido/],[{order:["x"]},/inexistente/],[{order:[]},/orden/],
  [{version:2},/versión/],[{extra:""},/inesperados/],[{sections:[{...a,extra:1},b]},/inesperados/],
  [{difficulty:"fácil"},/dificultad/],[{bpm:39},/tempo/],[{bpm:201},/tempo/],[{bpm:60.5},/tempo/],
  [{title:"<script>alert(1)</script>"},/texto plano/],[{style:"https://test.invalid"},/texto plano/],
  [{title:"javaScript:alert(1)"},/texto plano/],[{key:" "},/texto plano/],
  [{sections:[a,{...b,bars:[]}]},/compases/],[{sections:[a,{...b,bars:[["40"]]}]},/compás 1/],
]) assert.throws(()=>validateSong({...template,...change}),error);
for (const cell of ["413","50","19 ","","1","  ","- ","2h3","400",null,10]) {
  assert.throws(()=>validateSong({...template,sections:[a,{...b,bars:[...b.bars,["40","20",cell,"-"]]}]}),
    /Estribillo.*compás 2.*celda 3/);
}
assert.equal(originals.filter(p=>matches(p.song,"ULTIMO","rock","inicial")).length,1);
assert.equal(originals.filter(p=>matches(p.song,"ULTIMO","rock","media")).length,0);
const score=arrangeSong(originals[0].song);
const second=score.appearances[3];
assert.equal(second.name,"Estribillo 2");
assert.equal(sequence(score,second)[0].bar,12);
assert.deepEqual(sequence(score,second).map(s=>s.note),sequence(score,score.appearances[1]).map(s=>s.note));
assert.throws(()=>transition(score,4));
const join=transition(score,0);
assert.deepEqual(join,{first:3,last:4});
for(const speed of [1,.75,.5]) {
  const steps=sequence(score,join);
  const bpm=68*speed;
  const scheduled=[],visible=[];
  const clock=transport(steps,0,-4,bpm,true,e=>{scheduled.push(e);return ()=>{};},e=>visible.push(e));
  for(let t=0;t<(4+8*3)*60/bpm-.01;t+=.01) clock.tick(t);
  assert.equal(visible.filter(e=>e.bar===-1).length,4);
  assert.deepEqual(visible.filter(e=>e.bar>=0 && e.beat===0).map(e=>e.bar),[3,4,3,4,3,4]);
  assert.deepEqual(scheduled.slice(0,visible.length),visible);
  visible.filter(e=>e.index===0).forEach((e,i)=>assert.ok(Math.abs(e.time-(4+i*8)*60/bpm)<1e-8));
}
console.log("Repertorio, JSON v1, búsqueda, apariciones y transiciones a tres velocidades verificados.");

const catalog=itemsFor("first",[]);
const add={kind:"import",song:template,id:"local-1",copy:false};
const imported=planChange(catalog,"first",add);
const own=itemsFor("first",[imported]);
assert.deepEqual(itemsFor("second",[imported]),catalog);
assert.ok(duplicate(own,decodeSong(bytes(JSON.stringify(template,null,2)))));
assert.throws(()=>planChange(own,"first",add),DuplicateSong);
assert.throws(()=>planChange(catalog,"first",{kind:"remove",id:catalog[0].id,revision:1}));
const rate={kind:"rate",id:imported.id,revision:1,section:"b",value:"learned"};
const rated=planChange(own,"first",rate);
assert.deepEqual(rated.progress,{[ratingKey("b")]:"learned"});
assert.equal(rated.progress.whole,undefined);
const updated=itemsFor("first",[rated]);
assert.deepEqual(own.at(-1).progress,{});
const complete=planChange(updated,"first",{...rate,section:null});
assert.equal(complete.progress.whole,"learned");
assert.equal(complete.progress[ratingKey("b")],"learned");
const prior=planChange(catalog,"first",{...rate,id:catalog[0].id,section:null});
assert.deepEqual(itemsFor("first",[{...prior,revision:2}])[0].progress,{});
assert.throws(()=>planChange(own,"first",{...rate,revision:2}));
assert.equal(planChange(updated,"first",{kind:"remove",id:imported.id,revision:1}),null);
const copy=planChange(updated,"first",{...add,id:"local-2",copy:true});
assert.deepEqual(copy.progress,{});
assert.deepEqual(decodeSong(bytes(serializeSong(complete.song))),template);
assert.equal(lessons.length,100);
console.log("Confirmación de copias, aislamiento de cuentas y avance por sección, pieza y versión verificados.");
