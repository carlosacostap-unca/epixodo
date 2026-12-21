import type { AudioBus } from "../context";
import type { BassInput } from "../input";
import { createVoices, initialMix } from "../sounds";
import { analyze } from "../tuner";
import type { Observation } from "../tracker";
import { positions, pulse, type Question } from "./music";
import { readAnswer, rhythm } from "./answer";

export type Job =
  | {kind:"listen"|"compare"; mode:Question["mode"]; sounds:number[]}
  | {kind:"tap"|"instrument"; question:Question; delay:number|null};
export type Cue = {kind:Job["kind"]; text:string; beat:number; active:boolean};
type Events = {cue:(cue:Cue)=>void; fail:(reason:string)=>void; done:(answer?:number[])=>void};
const blocked = "No hay salida de audio disponible. Revisá el sonido del navegador y volvé a escuchar.";
const unclear = "No se distinguieron ataques claros. Probá de nuevo o respondé manualmente. No se contó un error.";

// The studio releases its transport before mounting this room. Use its audio
// clock for clicks, response onsets and taps, without a course session.
export function earPlayer(bus:AudioBus,input:BassInput) {
  let cancel:(()=>void) | undefined;
  let tap:(()=>void) | undefined;
  function stop() { cancel?.(); }
  function run(job:Job,volume:number,events:Events) {
    stop();
    if (!volume) return events.fail("Subí el volumen del reto para poder escucharlo.");
    if (document.hidden) return events.fail(blocked);
    const signal = job.kind==="instrument" ? input.analysis() : undefined;
    if (job.kind==="instrument") {
      if (!signal || signal.status!=="ready") return events.fail("Calibrá la entrada o usá las opciones.");
      if (job.question.mode==="rhythm" && job.delay===null)
        return events.fail("Calibrá el ritmo en Práctica o marcá los pulsos manualmente.");
    }
    let context:AudioContext;
    try { context = bus.open("player"); }
    catch { bus.release("player"); events.fail(blocked); return; }
    let voices:ReturnType<typeof createVoices> | undefined;
    let release:(()=>void) | undefined, unwatch:(()=>void) | undefined;
    const frames:Observation[] = [];
    const times:number[] = [];
    let start=0,end=0,tail=0,scheduled=false,previous="";
    const requested = performance.now();
    function cleanup() {
      if (cancel!==cleanup) return;
      cancel = tap = undefined;
      window.clearInterval(timer);
      unwatch?.();
      release?.();
      voices?.stop();
      bus.release("player");
    }
    cancel = cleanup;
    function fail(reason:string) {
      if (cancel!==cleanup) return;
      cleanup();
      events.fail(reason);
    }
    function cue(text:string,beat=-1,active=false) {
      if (text===previous) return;
      previous=text;
      events.cue({kind:job.kind,text,beat,active});
    }
    function click(time:number,i:number) {
      voices!.schedule({bar:-1,column:i,index:i,time,duration:pulse,beat:i,beats:1,note:null},"clean",true);
    }
    function bass(n:number,time:number,duration:number) {
      voices!.bass(positions(n)[0],"clean",time,duration);
    }
    function schedule() {
      voices = createVoices(context,{...initialMix,bass:volume,click:volume*.55});
      scheduled = true;
      const now=context.currentTime+.06;
      if ("sounds" in job) {
        const {mode,sounds} = job;
        start = now;
        if (mode==="rhythm") {
          for (let i=0;i<4;i++) click(start+i*pulse,i);
          sounds.forEach((hit,i)=>{ if (hit) bass(33,start+i*pulse/2,.26); });
          end=start+4*pulse;
        } else if (mode==="roots") {
          sounds.forEach(n=>bass(n,start,1.45));
          end=start+1.5;
        } else {
          sounds.forEach((n,i)=>bass(n,start+i*.8,.62));
          end=start+sounds.length*.8;
        }
        tail=.35;
        cue(job.kind==="listen" ? "Escuchá el reto…" : "Reproduciendo…");
        return;
      }
      const timed = job.question.mode==="rhythm";
      start = now+(timed ? 4*pulse : .8);
      end = start+(timed ? 4*pulse : job.question.answer.length*1.25+1.5);
      tail = signal ? .25+Math.max(0,(job.delay ?? 0)/1000) : 0;
      if (timed) {
        for (let i=0;i<4;i++) {
          click(now+i*pulse,i);
          click(start+i*pulse,i);
        }
      }
      if (signal) {
        unwatch = input.subscribe(()=>{
          const next = input.analysis();
          if (next?.source!==signal.source || next.status!=="ready")
            fail("Se interrumpió la entrada. Podés responder manualmente sin perder el intento.");
          else if (input.snapshot().clipped)
            fail("La entrada satura. Bajá la ganancia o respondé manualmente. No se contó un error.");
        });
        // The example and its release have finished. Require fresh quiet
        // before opening the gate, then filter on the original onset time.
        release = analyze(signal.source,signal.threshold,true,frame=>{
          if (frame.status==="unavailable") fail(unclear);
          else frames.push(frame);
        });
      } else {
        tap = ()=>{
          const t = context.currentTime-start;
          if (t>=-pulse/4 && t<4*pulse && t-(times.at(-1) ?? -1)>.08) times.push(t);
        };
      }
    }
    function tick() {
      if (cancel!==cleanup) return;
      if (document.hidden) return fail("Se pausó el audio. Volvé a escuchar el reto.");
      if (context.state!=="running") {
        if (scheduled || performance.now()-requested>900) fail(blocked);
        return;
      }
      if (!scheduled) {
        try { schedule(); }
        catch { fail(blocked); }
        return;
      }
      const now=context.currentTime;
      if (now>=end+tail) {
        cleanup();
        if ("sounds" in job) return events.done();
        const answer = job.kind==="tap" ? rhythm(times) : readAnswer(job.question,frames,start,end,job.delay);
        if (answer) events.done(answer);
        else events.fail(job.kind==="tap" ? "Marcá un ataque por corchea como máximo. Probá otra vez." : unclear);
      } else if ("question" in job) {
        const beat = Math.floor((now-start)/pulse);
        if (now>=end) cue("Comprobando…");
        else if (job.question.mode==="rhythm") {
          const count = Math.max(0,beat+4)%4;
          cue((beat<0 ? "Cuenta previa" : "Tu turno")+" · "+(count+1)+" / 4",count,beat>=0);
        } else cue(now<start ? "Apagá las cuerdas…" : "Tocá ahora · "+Math.ceil(end-now)+" s",-1,now>=start);
      }
    }
    cue("Preparando audio…");
    const timer = window.setInterval(tick,25);
    tick();
  }
  return {run,stop,tap:()=>tap?.()};
}
