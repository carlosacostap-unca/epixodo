import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeGuide, validateGuide, maxBytes, parseChord } from "../app/modules/bass/guides/guide.ts";
import { draftOf, editMark, finishDraft, ms, preview, splitMark, stamp, time } from "../app/modules/bass/guides/draft.ts";

const file=readFileSync(new URL("../public/bass/guia-acordes.json",import.meta.url));
const example=decodeGuide(file);
const [,first,second]=example.sections;
assert.equal(first.name,second.name);
assert.notEqual(first.id,second.id);
assert.deepEqual(finishDraft(draftOf(example)),example);
assert.equal(preview(example.sections[0])[0].chord,undefined);
assert.equal(preview(first).at(-1).chord,null);
assert.deepEqual(decodeGuide(Buffer.concat([file,Buffer.alloc(maxBytes-file.length,32)])),example);
assert.throws(()=>decodeGuide(new Uint8Array(maxBytes+1)),/256 KiB/);
assert.throws(()=>decodeGuide(new Uint8Array([255])),/UTF-8/);
assert.equal(parseChord("C#m").label,"Do♯ menor");
assert.equal(parseChord("Dbm").symbol,"C♯m");
assert.equal(parseChord("A#").symbol,"B♭");
assert.equal(parseChord("Cb").label,"Si mayor");
assert.equal(parseChord("B#").label,"Do mayor");
assert.equal(parseChord("D7"),null);
for (const patch of [{format:"other"},{title:" "},{source:"<script>"},{version:2},{owner:"me"},
  {videoId:"https://youtu.be/M7lc1UVf-VE"},{videoId:"../x"},{sections:[first,first]},
  {sections:[first,{...second,start:13000}]},{sections:new Array(257).fill(first)},
  {sections:[{...first,segments:new Array(4097).fill(first.segments[0])}]}])
  assert.throws(()=>validateGuide({...example,...patch}));
for (const patch of [{start:-1},{start:4000.5},{end:4000},{end:15000},{start:1},
  {chord:"G7"},{chord:42},{foo:true},{end:8001}]) {
  const segments=first.segments.map((s,i)=>i===0?{...s,...patch}:s);
  assert.throws(()=>validateGuide({...example,sections:[{...first,segments}]}),/Sección 1, marca/);
}
const video={...example,videoId:"M7lc1UVf-VE"};
assert.deepEqual(decodeGuide(Buffer.from(JSON.stringify(video))),video);
for (const value of [0,1,10,8500,61000,3600123]) assert.equal(ms(time(value)),value);
assert.equal(ms("8,5"),8500);
for (const text of ["","1:60","-1","00:01.0001","4x"]) assert.ok(Number.isNaN(ms(text)));
const draft=draftOf();
const em=stamp(draft.sections[0],4000,"Em");
const c=stamp(em,8000,"C");
assert.throws(()=>stamp(c,8000,"D"));
const closed=stamp(c,12000);
const read=part=>finishDraft({...draft,title:"Ensayo",source:"Propia",sections:[part]}).sections[0];
assert.deepEqual(preview(read(closed)).map(s=>[s.start,s.end,s.chord]),[
  [0,4000,undefined],[4000,8000,"Em"],[8000,12000,"C"],
]);
const moved=editMark(editMark(closed,1,{start:""}),1,{start:"00:08.500"});
assert.equal(read(moved).segments[0].end,8500);
assert.equal(read(closed).segments[0].end,8000);
const split=splitMark(moved,1);
assert.equal(read(split).segments[2].start,10250);
const rest=stamp(stamp(moved,13000,null),15000);
assert.deepEqual(preview(read(rest)).map(s=>s.chord),[undefined,"Em","C",undefined,null]);
assert.throws(()=>read({...closed,segments:[...closed.segments,{start:"00:11",end:"00:12",chord:"G"}]}),/superpone/);
console.log("Guías de acordes v1 · equivalencias, intervalos, marcas, secciones y archivos verificados.");

const { nextRow, Conflict }=await import("../app/modules/bass/guides/storage.ts");
const create={kind:"save",id:"one",revision:0,guide:example};
const saved=nextRow("a",create);
assert.equal(saved.revision,1);
assert.throws(()=>nextRow("a",create,saved),Conflict);
const edit={...create,revision:1,guide:video};
const updated=nextRow("a",edit,saved);
assert.equal(updated.revision,2);
assert.throws(()=>nextRow("a",edit,updated),Conflict);
assert.throws(()=>nextRow("b",edit,saved),Conflict);
assert.throws(()=>nextRow("a",edit),Conflict);
assert.equal(nextRow("a",{kind:"delete",id:"one",revision:2},updated),null);
assert.deepEqual(updated.guide,video);
console.log("Guías privadas · titular, revisión, conflicto entre pestañas y borrado verificados.");
