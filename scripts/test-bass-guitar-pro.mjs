import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { model } from "@coderline/alphatab/core";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { binary, container, exercise } from "./bass-gp-fixtures.mjs";
import { extension, limits, milliseconds, suggestion } from "../app/modules/bass/guitar-pro/model.ts";
import { readPiece } from "../app/modules/bass/guitar-pro/reader.ts";
import { importFile } from "../app/modules/bass/guitar-pro/import-file.ts";
import { normalize } from "../app/modules/bass/guitar-pro/normalize.ts";
import { timeline } from "../app/modules/bass/guitar-pro/timeline.ts";
import { library, validate } from "../app/modules/bass/guitar-pro/storage.ts";

function checkEntry(p, part) {
  assert.equal(suggestion(p.parts), part);
  assert.equal(p.selected, null);
  const events = p.events.filter(e => e.part === part);
  assert.equal(events.some(e => e.kind === "chord"), false);
  assert.ok(events.slice(0,4).every(e => e.kind === "rest" && e.end - e.start === 4 * p.units));
  const notes = events.filter(e => e.kind === "attack");
  assert.equal(p.visits[notes[0].visit].bar, 4);
  assert.equal(milliseconds(p, notes[0].start), 8000);
  assert.equal(notes.filter(e => e.visit === 4).length, 8);
  assert.deepEqual(notes.slice(0,8).map(e => milliseconds(p,e.start)), [8000,8250,8500,8750,9000,9250,9500,9750]);
  assert.ok(notes.slice(0,8).every(e => e.string === 4 && e.fret === notes[0].fret && e.midi === 28 + e.fret));
  return notes;
}

for (const format of [3,4,5,6,7,8]) {
  const bytes = format < 6 ? binary(format) : container(format);
  const name = "test.GP" + (format < 6 ? format : format === 6 ? "X" : "");
  const piece = readPiece(name, bytes);
  assert.equal(piece.format, format);
  assert.equal(checkEntry(piece,0)[0].fret, 15);
  assert.throws(() => readPiece(name, bytes.slice(0, bytes.length / 2)));
}
checkEntry(readPiece("compressed.gpx",container(6,true)),0);
if (process.env.BASS_GP_TEST_FILE) {
  const piece = readPiece("private.gp4",new Uint8Array(readFileSync(process.env.BASS_GP_TEST_FILE)));
  assert.equal(piece.parts.length,4);
  assert.equal(piece.parts[2].name,"A. Clayton");
  assert.equal(piece.bars.length,80);
  assert.ok(piece.bars.every(bar => bar.numerator === 4 && bar.denominator === 4));
  assert.equal(piece.tempo[0].bpm,120);
  assert.equal(checkEntry(piece,2).length,608);
  console.log("GP4 privado verificado localmente");
}
assert.throws(() => readPiece("wrong.gp3",binary()), /extensión/);
assert.throws(() => readPiece("fake.gp",new Uint8Array(42)), /Cabecera/);
assert.throws(() => readPiece("cut.gp4",binary().slice(0,-1)), /incompleta/);
assert.throws(() => extension("large.gp",limits.input+1), /10 MiB/);
const large = container(6,true);
new DataView(large.buffer).setUint32(4,limits.expanded+1,true);
assert.throws(() => readPiece("big.gpx",large), /64 MiB/);
const badZip = container(8);
const directory = new DataView(badZip.buffer);
directory.setUint32(directory.getUint32(badZip.length-6,true)+24,limits.expanded+1,true);
assert.throws(() => readPiece("big.gp",badZip), /64 MiB/);
const score = exercise();
score.title = "<img src=x onerror=alert(1)>";
score.notices = "private-comment";
score.tracks[0].name = "Guitarra";
const p = normalize(score,4);
assert.equal(p.title, score.title);
assert.ok(!JSON.stringify(p).includes("private-comment"));
assert.equal(suggestion(p.parts),0);
const track = score.tracks[0], staff = track.staves[0];
score.tracks.push(track);
assert.equal(suggestion(normalize(score,4).parts),null);
score.tracks.pop();
for (const tuning of [[43,38,33,26],[43,38,33,28,23]]) {
  staff.stringTuning.tunings = tuning;
  assert.equal(suggestion(normalize(score,4).parts),null);
}
staff.stringTuning.tunings = [43,38,33,28];
staff.capo = 2;
assert.equal(suggestion(normalize(score,4).parts),null);
staff.capo = 0;
staff.isPercussion = true;
assert.equal(suggestion(normalize(score,4).parts),null);
staff.isPercussion = false;
track.name = "Bajo";
track.playbackInfo.program = 26;
assert.equal(suggestion(normalize(score,4).parts),null);

const bars = structuredClone(p.bars);
bars[0].length = p.units;
bars[0].pickup = true;
bars[1].repeatStart = true;
bars[1].section = "A";
bars[2].endings = 1;
bars[2].repeats = 2;
bars[2].tempos = [{ offset: p.units, bpm: 60, linear: false }];
bars[3].endings = 2;
bars[3].numerator = 3;
bars[3].length = 3 * p.units;
const run = timeline(bars,p.units);
assert.equal(run.follow,true);
assert.deepEqual(run.visits.map(v => v.bar),[0,1,2,1,3,4]);
assert.deepEqual(run.visits.map(v => milliseconds({...p,...run},v.start)),[0,500,2500,6000,8000,9500]);
assert.equal(run.visits[4].pass,2);
bars[1].directions = [3];
assert.equal(timeline(bars,p.units).follow,false);
bars[1].directions = [];
bars[2].tempos[0].linear = true;
assert.equal(timeline(bars,p.units).follow,false);
bars[2].repeats = limits.visits + 1;
assert.throws(() => timeline(bars,p.units), /apariciones|ciclo/);
const rich = exercise();
const stave = rich.tracks[0].staves[0];
const last = stave.bars[4], beats = last.voices[0].beats;
const chord = new model.Chord();
chord.name = "Em";
stave.addChord("a",chord);
beats[0].chordId = "a";
beats[0].notes[0].isGhost = true;
beats[1].notes[0].isTieDestination = true;
beats[1].notes[0].tieOrigin = beats[0].notes[0];
const extra = new model.Note();
extra.string = 2; extra.fret = 2;
beats[0].addNote(extra);
for (const beat of beats.slice(0,3)) {
  beat.tupletNumerator = 3; beat.tupletDenominator = 2;
}
last.voices.push(last.voices[0]);
const detail = normalize(rich,4);
const events = detail.events.filter(e => e.visit === 4);
assert.equal(events[0].chord,"Em");
assert.ok(events[1].effects.includes("fantasma"));
assert.equal(events[1].start,events[2].start);
assert.equal(events[3].kind,"hold");
assert.equal(detail.events[events[3].origin],events[1]);
assert.equal(events[4].end - events[1].start,detail.units);
assert.ok(events.some(e => e.voice === 1));

const originalWorker = globalThis.Worker;
let stopped = 0;
try {
  globalThis.Worker = class { postMessage() {} terminate() { stopped++; } };
  const abort = new AbortController();
  const file = new File([binary()],"study.gp4");
  const future = importFile(file,abort.signal);
  abort.abort();
  await assert.rejects(future,{name:"AbortError"});
  assert.equal(stopped,1);
} finally {
  if (originalWorker) globalThis.Worker = originalWorker;
  else delete globalThis.Worker;
}

const previous = globalThis.indexedDB;
globalThis.indexedDB = new IDBFactory();
try {
  const signal = new AbortController().signal;
  const act = (kind, entry, owner="one") => library(owner,signal,{kind,entry});
  const save = (piece, owner="one") => library(owner,signal,{kind:"save",piece});
  assert.deepEqual((await library("one",signal)).entries,[]);
  assert.deepEqual(await indexedDB.databases(),[]);
  const saved = await save({...p,selected:0});
  const entry = saved.entries[0];
  assert.equal((await act("open",entry)).piece.selected,0);
  assert.throws(() => validate({...saved.piece,selected:5},entry));
  assert.throws(() => validate({...saved.piece,events:[{}]},entry));
  await assert.rejects(act("open",entry,"two"));
  await assert.rejects(act("delete",entry,"two"));
  const aborted = new AbortController();
  const opening = library("one",aborted.signal,{kind:"open",entry});
  aborted.abort();
  await assert.rejects(opening,{name:"AbortError"});
  const other = {...p,id:crypto.randomUUID()};
  const put = IDBObjectStore.prototype.put;
  try {
    IDBObjectStore.prototype.put = function(...args) {
      if (this.name === "entries") throw new DOMException("full","QuotaExceededError");
      return put.apply(this,args);
    };
    await assert.rejects(save(other),{name:"QuotaExceededError"});
  } finally { IDBObjectStore.prototype.put = put; }
  assert.deepEqual((await act("open",entry)).piece,saved.piece);
  assert.equal((await save(other)).entries.length,2);
  await save(p,"two");
  const writes = await Promise.allSettled([save(saved.piece),save(saved.piece)]);
  assert.equal(writes.filter(x=>x.status==="fulfilled").length,1);
  await assert.rejects(act("delete",entry),/pestaña/);
  const db = await new Promise(resolve=>{
    const req = indexedDB.open("epixodo-bass-guitar-pro");
    req.onsuccess = ()=>resolve(req.result);
  });
  const stores = ["alignments","attempts","variants"];
  const tx = db.transaction(stores,"readwrite");
  for (const name of stores) {
    for (const [owner,piece] of [["one",p.id],["two",p.id],["one",other.id]]) {
      tx.objectStore(name).put({owner,piece,id:"item"});
    }
  }
  const remaining = await act("delete",{...entry,revision:2});
  assert.deepEqual(remaining.entries.map(item=>item.id),[other.id]);
  assert.equal((await act("open",entry,"two")).piece.id,p.id);
  for (const name of stores) {
    const rows = await new Promise(resolve=>{
      const req = db.transaction(name).objectStore(name).getAll();
      req.onsuccess = ()=>resolve(req.result);
    });
    assert.equal(rows.length,2);
    assert.ok(rows.every(row=>row.owner==="two" || row.piece===other.id));
  }
  db.close();
} finally {
  if (previous) globalThis.indexedDB = previous;
  else delete globalThis.indexedDB;
}
console.log("Guitar Pro GP3–8, cronología, pistas y biblioteca local OK");
