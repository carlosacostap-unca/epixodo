import type { BassInput } from "../input";
import type { Lesson } from "../course";

export const maxSeconds = 300;
export const maxBytes = 32 * 1024 * 1024;
export type Passage = Pick<Lesson,"id"|"version"> & { first:number; last:number; bpm:number; offset:number };
export type Take = {
  id:string; date:number; duration:number; processed:boolean; audio:Blob; passage?:Passage;
};
type Status = { phase:"idle"|"recording"|"finishing"|"error"; processed:boolean; seconds:number; message:string };
const idle:Status = {phase:"idle",processed:false,seconds:0,message:""};
const formats = ["audio/webm;codecs=opus","audio/ogg;codecs=opus","audio/mp4","audio/webm","audio/ogg"];

export function recordingFormat() {
  try {
    if (typeof MediaRecorder==="undefined" || typeof AudioContext==="undefined" ||
        !AudioContext.prototype.createMediaStreamDestination) return "";
    const player = document.createElement("audio");
    return formats.find(type=>MediaRecorder.isTypeSupported(type) && player.canPlayType(type)) ?? "";
  } catch { return ""; }
}

export function extension(type:string) {
  switch (type.split(";")[0].toLowerCase()) {
    case "audio/mp4": return "m4a";
    case "audio/ogg": return "ogg";
    case "audio/webm": return "webm";
    default: return "bin";
  }
}

export function createCapture(input:BassInput) {
  const listeners = new Set<()=>void>();
  let state = idle;
  function publish(next:Status) {
    state = next;
    listeners.forEach(listener=>listener());
  }
  let active:{
    end:(reason:string,discard?:boolean)=>void;
    mark:(passage:Passage)=>void;
    invalidate:()=>void;
  } | undefined;

  function start(processed:boolean, confirmed:AudioNode, receive:(take:Take)=>void) {
    if (active) return;
    const format = recordingFormat();
    const source = input.recordingSource(processed);
    if (!format || document.hidden || !source || source!==confirmed || source.context.state!=="running") {
      publish({...idle,phase:"error",message:"Revisá la entrada y el modo antes de volver a grabar."});
      return;
    }
    const ctx = source.context as AudioContext;
    let destination:MediaStreamAudioDestinationNode | undefined;
    let recorder:MediaRecorder | undefined;
    let unwatch:(()=>void) | undefined;
    let ticker:number, deadline:number, closing:number;
    let started = 0, duration = 0, bytes = 0;
    let detached = false, finishing = false, overflow = false;
    let reason = "";
    let passage:Passage | undefined;
    const chunks:Blob[] = [];
    const date = Date.now();
    const token = {
      end,
      mark(next:Passage) {
        if (!passage && !finishing) passage = {...next,offset:next.offset-started};
      },
      invalidate() { if (!finishing) passage = undefined; },
    };
    active = token;

    function detach() {
      if (detached) return;
      detached = true;
      unwatch?.();
      window.clearInterval(ticker);
      window.clearTimeout(deadline);
      if (destination) {
        try { confirmed.disconnect(destination); } catch { /* Input already disconnected. */ }
        destination.stream.getTracks().forEach(track=>track.stop());
      }
    }
    function release() {
      detach();
      window.clearTimeout(closing);
      if (recorder) recorder.onpause = recorder.onstop = recorder.onerror = recorder.ondataavailable = null;
      active = undefined;
    }
    function complete() {
      if (active!==token) return;
      if (!finishing) {
        duration = elapsed();
        reason = "El navegador interrumpió la grabación.";
      }
      release();
      if (!bytes || !duration) {
        publish({...idle,phase:"error",message:reason+" No se obtuvo audio válido. Probá otra toma."});
        return;
      }
      const type = chunks[0].type || recorder?.mimeType || format;
      const audio = new Blob(chunks,{type});
      if (passage && (passage.offset<0 || passage.offset>=duration)) passage = undefined;
      publish({...idle,message:reason});
      receive({id:crypto.randomUUID(),date,processed,duration,audio,passage});
    }
    function elapsed() { return Math.min(maxSeconds,Math.max(0,ctx.currentTime-started)); }
    function end(why:string, discard=false) {
      if (active!==token) return;
      if (discard) {
        release();
        chunks.length = 0;
        try { if (recorder && recorder.state!=="inactive") recorder.stop(); }
        catch { /* The isolated destination is already disconnected. */ }
        return;
      }
      if (finishing) return;
      finishing = true;
      reason = why;
      duration = elapsed();
      publish({phase:"finishing",processed,seconds:duration,message:why});
      // stop queues one last dataavailable before stop. Keep the handlers
      // until then, while immediately disconnecting the instrument branch.
      try { if (recorder && recorder.state!=="inactive") recorder.stop(); }
      catch { reason = "El navegador interrumpió el cierre."; }
      detach();
      closing = window.setTimeout(complete,5000);
    }
    try {
      destination = ctx.createMediaStreamDestination();
      destination.channelCount = 1;
      recorder = new MediaRecorder(destination.stream,{mimeType:format,audioBitsPerSecond:128000});
      recorder.ondataavailable = event=>{
        if (active!==token || !event.data.size || overflow) return;
        if (bytes+event.data.size>maxBytes) {
          // Never slice an encoded packet or append later chunks after a gap.
          overflow = true;
          reason = "Se alcanzó el límite de 32 MiB.";
          end(reason);
          return;
        }
        bytes += event.data.size;
        chunks.push(event.data);
        if (bytes===maxBytes) end("Se alcanzó el límite de 32 MiB.");
      };
      recorder.onstop = complete;
      recorder.onpause = ()=>end("El navegador pausó la grabación.");
      recorder.onerror = ()=>end("Se interrumpió la grabación.");
      source.connect(destination);
      started = ctx.currentTime;
      recorder.start(500);
      publish({phase:"recording",processed,seconds:0,message:""});
      unwatch = input.subscribe(()=>{
        if (source!==input.recordingSource(processed))
          end(processed ? "Se interrumpió la salida amplificada." : "Se interrumpió la entrada.");
      });
      deadline = window.setTimeout(()=>end("Se alcanzaron los cinco minutos."),maxSeconds*1000);
      ticker = window.setInterval(()=>{
        if (active!==token || finishing) return;
        const seconds = elapsed();
        if (seconds>=maxSeconds) end("Se alcanzaron los cinco minutos.");
        else if (Math.floor(seconds)!==Math.floor(state.seconds)) publish({...state,seconds:Math.floor(seconds)});
      },200);
    } catch {
      release();
      publish({...idle,phase:"error",message:"No se pudo iniciar el grabador. Podés seguir practicando."});
    }
  }

  return {
    start, snapshot:()=>state,
    subscribe(listener:()=>void) { listeners.add(listener); return ()=>{listeners.delete(listener);}; },
    stop(reason="") { active?.end(reason); },
    cancel() { active?.end("",true); publish(idle); },
    mark(passage:Passage) { active?.mark(passage); },
    invalidate() { active?.invalidate(); },
  };
}
export type Capture = ReturnType<typeof createCapture>;
