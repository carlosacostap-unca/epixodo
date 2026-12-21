import type { AudioBus } from "../context";
import { decode, peaks, seekPoint, type Track } from "./review";
import { maxSeconds } from "./capture";

type Snapshot = {
  track?:Track; position:number; length:number; playing:boolean; loading:boolean; error:string;
  wave:number[][];
};
const empty:Snapshot = {position:0,length:0,playing:false,loading:false,error:"",wave:[]};

// Only this deck owns the review source, including during an A/B switch.
export function createDeck(bus:AudioBus, stopMusic:()=>void) {
  let snapshot = empty;
  let request:AbortController | undefined;
  let buffer:AudioBuffer | undefined;
  let source:AudioBufferSourceNode | undefined;
  let origin = 0, timer = 0;
  const listeners = new Set<()=>void>();
  function update(values:Partial<Snapshot>) {
    snapshot = {...snapshot,...values};
    listeners.forEach(fn=>fn());
  }
  function position() {
    return source ? Math.min(snapshot.length,source.context.currentTime-origin) : snapshot.position;
  }
  function halt() {
    const at = position();
    window.clearInterval(timer);
    if (source) {
      source.onended = null;
      source.disconnect();
      source.stop();
      source = undefined;
    }
    bus.release("review");
    return at;
  }
  function pause() {
    if (snapshot.playing) update({position:halt(),playing:false});
  }
  function clear() {
    request?.abort();
    buffer = undefined;
    halt();
    update(empty);
  }
  function play(at=position()) {
    if (!buffer) return;
    halt();
    stopMusic();
    if (at>=snapshot.length) at=0;
    try {
      const ctx = bus.open("review");
      source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.onended = ()=>{ halt(); update({position:0,playing:false}); };
      const start = ctx.currentTime;
      origin = start-at;
      source.start(start,at,snapshot.length-at);
      update({playing:true,position:at,error:""});
      timer = window.setInterval(()=>{
        if (ctx.state!=="running") pause();
        else update({position:position()});
      },80);
    } catch {
      halt();
      update({playing:false,error:"No se pudo reproducir. Podés exportar el audio."});
    }
  }
  async function select(track:Track) {
    const previous = snapshot.track;
    const at = halt();
    const playing = snapshot.playing;
    request?.abort();
    request = new AbortController();
    const {signal} = request;
    buffer = undefined;
    update({...empty,track,loading:true,playing});
    try {
      const decoded = await decode(track,signal);
      if (signal.aborted) return;
      const length = Math.min(maxSeconds,decoded.duration);
      const target = previous ? seekPoint(previous,track,at,length) : 0;
      buffer = decoded;
      update({wave:peaks(decoded.getChannelData(0)),length,position:target,loading:false});
      if (snapshot.playing && target<length) play(target);
      else update({playing:false});
    } catch {
      if (!signal.aborted) update({loading:false,playing:false,error:track.example ?
        "No se pudo preparar el ejemplo." : "No se pudo decodificar esta toma. Podés exportar el archivo original."});
    }
  }
  return {
    select,play,pause,clear,
    seek(at:number) {
      if (!buffer) return;
      if (snapshot.playing && at>=snapshot.length) { pause(); update({position:snapshot.length}); }
      else if (snapshot.playing) play(at);
      else update({position:at});
    },
    snapshot:()=>snapshot,
    subscribe(fn:()=>void) {listeners.add(fn);return ()=>{listeners.delete(fn);};},
    watch:()=>bus.onReviewInterrupt(pause),
  };
}
export type Deck = ReturnType<typeof createDeck>;
