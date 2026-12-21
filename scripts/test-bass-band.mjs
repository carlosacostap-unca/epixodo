import assert from "node:assert/strict";
import { bandError, bandEvents, bandsFor, bandSteps, freeBand, grooves, keys, parseGroove, styles } from "../app/modules/bass/band.ts";
import { lessons } from "../app/modules/bass/course.ts";
import { createVoices, initialMix } from "../app/modules/bass/sounds.ts";
import { sequence, transport } from "../app/modules/bass/sequence.ts";

const full = band => ({first:0,last:band.bars.length-1,countIn:true,repeat:true});
const rock = freeBand("rock",4);
assert.deepEqual(rock.bars.map(b=>b.chord),["Em","C","G","D"]);
assert.deepEqual(freeBand("rock",9).bars.map(b=>b.chord),["Am","F","C","G"]);
assert.deepEqual(freeBand("blues",4).bars.map(b=>b.chord),
  ["E7","E7","E7","E7","A7","A7","E7","E7","B7","A7","E7","B7"]);
assert.throws(()=>freeBand("swing",4));
for (const key of [-1,12,2.1,NaN]) assert.throws(()=>freeBand("rock",key));
for (const bass of ["1... 5...", "1... 3... 8... .", "1... 4... .... ....", "1... -... .... ...."])
  assert.throws(()=>parseGroove({...grooves.rock.pattern,bass}));
for (const change of [{first:2,last:1},{first:-1},{last:4},{first:.1}])
  assert.throws(()=>bandSteps(rock,{...full(rock),...change},60),/compases/);
for (const bpm of [39,201,100.5,NaN]) assert.match(bandError(rock,full(rock),bpm),/40 y 200/);
assert.equal(keys.length,12);
assert.equal(styles.length,5);
const rhythm = band => band.bars.map(b=>b.hits.map(({part,at,length,accent,degree})=>[part,at,length,accent,degree]));
assert.equal(new Set(styles.map(s=>JSON.stringify(rhythm(freeBand(s,4))[0]))).size,5);
for (const style of styles) {
  const reference=freeBand(style,4);
  for (let key=0;key<12;key++) {
    const band=freeBand(style,key);
    assert.deepEqual(rhythm(band),rhythm(reference));
    const steps=bandSteps(band,full(band),60);
    assert.equal(steps.length,4*band.bars.length);
    band.bars.forEach((bar,i)=>{
      const events=steps.filter(step=>step.bar===i).flatMap(step=>bandEvents(band,{...step,time:step.beat,duration:1}));
      assert.equal(events.length,bar.hits.length);
      assert.equal(new Set(events.map(e=>e.part)).size,6);
      assert.equal(new Set(events.map(e=>e.part+"-"+e.at)).size,events.length);
      assert.equal(bar.root,(reference.bars[i].root+key+8)%12);
      events.forEach((hit,j)=>{
        assert.ok(hit.time>=0 && hit.duration>0 && hit.time+hit.duration<=4);
        hit.notes.forEach((midi,k)=>{
          const [low,high]={bass:[28,51],guitar:[43,61],keys:[55,80]}[hit.part];
          assert.ok(midi>=low && midi<=high);
          assert.equal(midi%12,(reference.bars[i].hits[j].notes[k]+key+8)%12);
        });
      });
    });
  }
}
const first=lessons[0];
assert.deepEqual(bandsFor(first).map(b=>b.style),["rock","pop"]);
assert.deepEqual(bandsFor({...first,version:2}),[]);
assert.deepEqual(bandsFor({...first,bars:[...first.bars,...first.bars]}),[]);
assert.deepEqual(bandsFor({...first,bars:[[{string:4,fret:1},null,null,null]]}),[]);
const compatible=lessons.filter(l=>bandsFor(l).length);
assert.equal(compatible.length,36);
for (const lesson of [...lessons.slice(0,12),...lessons.slice(62,72)]) assert.ok(bandsFor(lesson).length,lesson.id);
for (const lesson of compatible) {
  const before=structuredClone(lesson);
  for(const band of bandsFor(lesson)) {
    const steps=sequence(lesson,full(band));
    assert.equal(band.bars.length,lesson.bars.length);
    assert.equal(band.free,false);
    const events=steps.flatMap(s=>bandEvents(band,{...s,duration:s.beats,time:s.bar*4+s.beat}));
    assert.equal(events.length,band.bars.flatMap(b=>b.hits).length);
    assert.ok(events.every(e=>e.part!=="bass"));
  }
  assert.deepEqual(lesson,before);
}
// Instrument the actual scheduler and output graph, including cancelled sources.
const sources=[];
function parameter() {
  return {value:0, setValueAtTime(v){this.value=v;}, setTargetAtTime(v){this.value=v;},
    linearRampToValueAtTime(){}, exponentialRampToValueAtTime(){}};
}
function node(extra={}) {
  return {...extra,connect(dest){this.dest=dest;return dest;},disconnect(){this.dest=undefined;},
    start(time){this.time=time;sources.push(this);},stop(time){this.end=time;}};
}
const ctx={sampleRate:48000,currentTime:0,destination:{},
  createOscillator:()=>node({frequency:parameter()}), createGain:()=>node({gain:parameter()}),
  createBuffer:()=>({getChannelData:()=>new Float32Array(7680)}),createBufferSource:()=>node(),
  createBiquadFilter:()=>node({frequency:parameter(),Q:parameter()}),createWaveShaper:()=>node()};
const pair={...full(rock),last:1};
const steps=bandSteps(rock,pair,60);
const sound=createVoices(ctx,initialMix,rock);
const seen=[];
const clock=transport(steps,0,-4,60,true,e=>sound.schedule(e,"clean",false),e=>seen.push(e),1,true);
for(let i=0;i<16400;i++) {
  if (i===16350) clock.loop(false,i/100);
  clock.tick(i/100);
}
assert.equal(clock.tick(164),false);
assert.equal(seen.filter(e=>e.bar<0).length,4);
assert.deepEqual(seen.filter(e=>!e.index).map(e=>e.time),Array.from({length:20},(_,i)=>4+i*8));
assert.deepEqual(sources.filter(s=>[1350,820].includes(s.frequency?.value)).map(s=>s.time),
  Array.from({length:164},(_,i)=>i));
assert.equal(sources.filter(s=>s.time<4).length,4);
const expected=seen.flatMap(e=>bandEvents(rock,e)).reduce((n,h)=>n+(h.part==="snare"?2:h.notes.length||1),0);
assert.equal(sources.length,expected+164);
assert.equal(sources.filter(s=>s.frequency?.value===146).length,20*2*4);
const guitar=sources.find(s=>s.type==="triangle" && s.frequency.value>100);
const channel=guitar.dest.dest;
sound.volume("guitar",0);
assert.equal(channel.gain.value,0);
sound.volume("guitar",55);
assert.equal(channel.gain.value,.55);
sound.silenceBand(true);
assert.equal(channel.dest.gain.value,0);
sound.silenceBand(false);
assert.equal(channel.dest.gain.value,.58);
sound.stop();
assert.ok(sources.every(s=>!s.dest));

const cancelled=[];
const queued=transport(steps,0,0,60,true,e=>{
  cancelled.push(e);
  return ()=>{e.cancelled=true;};
},()=>{},1,true);
queued.tick(0);
queued.tick(.96);
queued.tempo(120,.97);
queued.tick(.98);
queued.tick(1);
queued.tick(1.5);
assert.deepEqual(cancelled.map(e=>[e.time,e.duration,!!e.cancelled]),[[0,1,false],[1,1,true],[1,.5,false],[1.5,.5,false]]);
const fast=lessons.find(l=>l.id==="dieciseis");
const times=[];
const locked=transport(sequence(fast,full(bandsFor(fast)[0])),0,0,60,false,e=>{
  times.push(e.time);return ()=>{};
},()=>{},1,true);
locked.tick(0);
locked.tempo(120,.1);
for (let i=1;i<140;i++) locked.tick(i/100);
assert.deepEqual(times.slice(0,6),[0,.25,.5,.75,1,1.125]);
console.log("Veinte vueltas con una cuenta, batería única, mezcla y cambio de tempo verificados.");
console.log("Banda verificada en cinco estilos, doce tonalidades y",compatible.length,"lecciones.");
