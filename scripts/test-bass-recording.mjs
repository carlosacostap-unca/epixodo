import assert from "node:assert/strict";
import {createCapture,extension,maxBytes,recordingFormat} from "../app/modules/bass/recording/capture.ts";
import {compatible,peaks,seekPoint} from "../app/modules/bass/recording/review.ts";

assert.equal(extension("audio/webm;codecs=opus"),"webm");
assert.equal(extension("audio/mp4"),"m4a");
assert.equal(extension("audio/ogg"),"ogg");
assert.deepEqual(peaks(Float32Array.of(-1,.5,.25,-.5),2),[[-1,.5],[-.5,.25]]);
const passage={id:"pulso",version:1,first:0,last:1,bpm:60,offset:2};
const a={take:{id:"a",passage},example:false};
const b={take:{id:"b",passage:{...passage,offset:4}},example:false};
assert.equal(seekPoint(a,b,3,10),5);
assert.equal(seekPoint(a,b,9,10),10);
assert.equal(seekPoint(b,{...a,example:true},6,9),2);
for (const change of [{version:2},{bpm:90},{first:1},{last:3},{offset:undefined},{id:"otro"}]) {
  assert.ok(!compatible(passage,{...passage,...change}));
}
assert.ok(!compatible(passage,undefined));

const globals=["window","document","MediaRecorder","AudioContext"].map(k=>[k,globalThis[k]]);
try {
  let created=0,stopped=0,detached=0,watch,deadline;
  const instances=[];
  const recorder=()=>instances.at(-1);
  const ctx={state:"running",currentTime:0,createMediaStreamDestination(){
    return {stream:{getTracks:()=>[{stop(){stopped++}}]}};
  }};
  const source={context:ctx,connect(){},disconnect(){detached++}};
  let current=source;
  const input={recordingSource:()=>current,subscribe(fn){watch=fn;return ()=>{watch=undefined}}};
  const capture=createCapture(input);
  const results=[];
  const start=()=>capture.start(false,source,t=>results.push(t));
  const emit=(data="xx")=>recorder().ondataavailable({data:new Blob([data],{type:"audio/webm;codecs=opus"})});
  globalThis.window={setInterval(){},clearInterval(){},setTimeout(fn,ms){if(ms===300000)deadline=fn},clearTimeout(){}};
  globalThis.document={hidden:false,createElement:()=>({canPlayType:()=>"probably"})};
  globalThis.AudioContext=class {createMediaStreamDestination(){}};
  globalThis.MediaRecorder=undefined;
  assert.equal(recordingFormat(),"");
  start();assert.equal(capture.snapshot().phase,"error");
  globalThis.MediaRecorder=class {
    static isTypeSupported(type){return type.startsWith("audio/webm")}
    constructor(){created++;instances.push(this)}
    start(ms){assert.equal(ms,500);this.state="recording"}
    stop(){this.state="inactive"}
  };
  current=undefined;start();assert.equal(created,0);
  current=source;start();start();assert.equal(created,1);
  capture.mark({...passage,offset:1});
  emit();ctx.currentTime=300;deadline();
  assert.equal(capture.snapshot().phase,"finishing");
  assert.equal(detached,1);assert.equal(stopped,1);assert.ok(!watch);
  capture.stop();start();assert.equal(created,1);
  const late=recorder().ondataavailable,finish=recorder().onstop;
  emit("y");finish();finish();
  assert.equal(results.length,1);assert.equal(results[0].duration,300);
  assert.equal(results[0].passage.offset,1);assert.equal(results[0].audio.size,3);
  start();ctx.currentTime++;late({data:new Blob(["old"])});finish();
  emit(new Uint8Array(maxBytes));assert.equal(capture.snapshot().phase,"finishing");
  emit();recorder().onstop();assert.equal(results[1].audio.size,maxBytes);
  start();ctx.currentTime++;emit();emit(new Uint8Array(maxBytes));recorder().onstop();
  assert.equal(results[2].audio.size,2);
  start();ctx.currentTime++;emit();current=undefined;watch();
  const closing=recorder().onstop;capture.cancel();closing();
  assert.equal(results.length,3);assert.equal(capture.snapshot().phase,"idle");
  current=source;start();capture.cancel();
  assert.equal(detached,5);assert.equal(stopped,5);assert.equal(results.length,3);
} finally {
  for(const [k,v] of globals) {
    if(v===undefined)delete globalThis[k];
    else globalThis[k]=v;
  }
}
console.log("Grabación voluntaria, límites, cierre tardío, descarte, forma de onda y sincronía de tomas verificados.");
