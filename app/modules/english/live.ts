import type { Level } from "./coach";
import { correctionInstruction, type CorrectionMode } from "./correction";
import type { TranscriptLine } from "./memory";
import { goal, stageAt } from "./day";
import { voiceCue, voiceTimeline, wrapUp } from "./hands-free";

export type ChangeCorrection = (mode: CorrectionMode) => Promise<boolean>;

type Config = {
  owner: string; lesson: string; scene?: number; level: Level;
  correction: CorrectionMode; signal: AbortSignal; ready: (change: ChangeCorrection) => void;
  caption: (speaker: "student" | "teacher", text: string) => void;
  selection?: { call_key: string; index: number };
  planDate?: string;
  handsFree?: {
    elapsed: number;
    seconds: () => number;
    subscribe: (update: () => void) => () => void;
    fallback: (seconds: number) => (() => void) | undefined;
  };
  ended: (lines: TranscriptLine[]) => void;
  finish: (reason: string) => void; spoken: () => void;
};

export function changeCorrection(events: RTCDataChannel, signal: AbortSignal, mode: CorrectionMode) {
  return instruct(events, signal, correctionInstruction(mode));
}

function instruct(events: RTCDataChannel, signal: AbortSignal, content: string) {
  return new Promise<boolean>(resolve => {
    if (signal.aborted || events.readyState !== "open") return resolve(false);
    const id = crypto.randomUUID();
    const timeout = setTimeout(() => complete(false), 12000);
    function complete(accepted: boolean) {
      clearTimeout(timeout);
      signal.removeEventListener("abort", cancel);
      events.removeEventListener("message", receive);
      resolve(accepted);
    }
    function cancel() { complete(false); }
    function receive(event: MessageEvent) {
      let item;
      try { item = JSON.parse(event.data); } catch { return; }
      if (item?.client_event_id !== id) return;
      if (item.type === "session.instructions.appended") complete(true);
      else if (item.type === "error" || item.type === "session.error") cancel();
    }
    signal.addEventListener("abort", cancel, { once: true });
    events.addEventListener("message", receive);
    try {
      events.send(JSON.stringify({
        type: "session.instructions.append", event_id: id, delegation_id: null,
        content,
      }));
    } catch { cancel(); }
  });
}

// GPT-Live interleaves speakers' fragments and has no fixed turn boundaries.
export function liveCaptions(caption: Config["caption"], spoken: Config["spoken"]) {
  const lines = { student: { text: "", end: 0 }, teacher: { text: "", end: 0 } };
  return (speaker: "student" | "teacher", delta: string, start: number, end: number) => {
    const line = lines[speaker];
    const words = /[\p{L}\p{N}]/u.test(delta);
    if (words && start - line.end > 1400) line.text = "";
    if (speaker === "student" && words && !line.text.trim()) spoken();
    if (!words && !line.text) return;
    line.end = end;
    line.text = (line.text + delta).slice(-350);
    caption(speaker, line.text);
  };
}

// Keep the dialogue in memory only, independently of the short visible captions.
export function transcript() {
  const lines: TranscriptLine[] = [];
  type Speaker = TranscriptLine["speaker"];
  const current: Partial<Record<Speaker, { line: TranscriptLine; end: number }>> = {};
  return {
    append(speaker: Speaker, text: string, start: number, end: number, stage?: number) {
      const active = current[speaker];
      if (active && active.line.stage === stage && (start - active.end <= 1400 || !/[\p{L}\p{N}]/u.test(text))) {
        active.line.text += text;
        active.end = end;
      } else {
        const line = { speaker, text, ...(stage !== undefined && { stage }) };
        lines.push(line);
        current[speaker] = { line, end };
      }
    },
    read: () => lines.filter(line => line.text.trim()),
  };
}

export async function openLive({ owner, lesson, scene, level, correction, signal, ready, caption, finish, spoken, selection, ended, planDate, handsFree }: Config) {
  if (signal.aborted) return;
  if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
    finish("Este navegador no admite voz en vivo. Podés seguir por turnos.");
    return;
  }
  const peer = new RTCPeerConnection();
  const audio = new Audio();
  const events = peer.createDataChannel("oai-events");
  let microphone: MediaStream | undefined;
  let timer: number | undefined;
  let started = false;
  let lastSpeech = 0;
  let waiting = false;
  let stopPrompt: (() => void) | undefined;
  let prompted = 0;
  let unsubscribe: (() => void) | undefined;
  const append = liveCaptions(caption, spoken);
  const dialogue = transcript();
  const fail = () => finish("Se cortó la conexión. Podés volver a llamar o seguir por turnos.");
  signal.addEventListener("abort", () => {
    unsubscribe?.();
    stopPrompt?.();
    window.clearTimeout(timer);
    microphone?.getTracks().forEach(track => track.stop());
    audio.pause();
    audio.srcObject = null;
    if (started) ended(dialogue.read());
    const cleanup = () => { window.clearTimeout(timer); events.close(); peer.close(); };
    if (events.readyState !== "open") return cleanup();
    events.onclose = cleanup;
    events.onmessage = event => {
      try { if (JSON.parse(event.data).type === "session.closed") cleanup(); } catch { /* pending events */ }
    };
    timer = window.setTimeout(cleanup, 3000);
    try { events.send(JSON.stringify({ type: "session.close" })); } catch { cleanup(); }
  }, { once: true });

  peer.onconnectionstatechange = () => {
    if (!signal.aborted && ["failed", "disconnected", "closed"].includes(peer.connectionState)) fail();
  };
  peer.ontrack = event => {
    if (signal.aborted) return;
    audio.srcObject = new MediaStream([event.track]);
    void audio.play().catch(() => {
      if (!signal.aborted) finish("Activá la reproducción de audio en el navegador y volvé a intentar.");
    });
  };
  events.onclose = () => { if (!signal.aborted) fail(); };
  events.onmessage = event => {
    if (signal.aborted) return;
    let item;
    try { item = JSON.parse(event.data); } catch { return; }
    if (item.type === "session.started" && !started) {
      started = true;
      window.clearTimeout(timer);
      if (handsFree) {
        const { elapsed, seconds, subscribe } = handsFree;
        const stopped = () => { if (!signal.aborted) finish("No se confirmó el cambio de actividad. Retomá la clase para continuar."); };
        lastSpeech = prompted = elapsed;
        waiting = true;
        const next = voiceTimeline(elapsed, text => {
          stopPrompt?.();
          waiting = true;
          prompted = lastSpeech = seconds();
          return instruct(events, signal, text);
        }, stopped);
        unsubscribe = subscribe(() => {
          const now = seconds();
          if (now >= goal) return finish("Completaste los 15 minutos.");
          next(now);
          // An acknowledged instruction doesn't guarantee that the model will speak.
          if (waiting && now - prompted >= (prompted === elapsed ? 5 : 8)) {
            waiting = false;
            stopPrompt = handsFree.fallback(now);
            if (!stopPrompt) void instruct(events, signal, voiceCue(now)).then(ok => { if (!ok) stopped(); });
          } else if (now < wrapUp && now - lastSpeech >= 22) {
            lastSpeech = now;
            void instruct(events, signal, "Si hay silencio, ofrecé ahora una pista oral breve para la actividad actual. No califiques el silencio.");
          }
        });
        timer = window.setTimeout(() => finish("Terminó el tiempo de la clase."), (goal - elapsed) * 1000 + 1000);
      } else timer = window.setTimeout(() => finish("Terminó la charla de 9 minutos."), 9 * 60000);
      ready(mode => changeCorrection(events, signal, mode));
    } else if (item.type === "session.closed") finish("Charla finalizada.");
    else if ((item.type === "error" || item.type === "session.error") && !item.client_event_id) fail();
    else if (started && typeof item.delta === "string" && item.delta &&
        ["session.input_transcript.delta", "session.output_transcript.delta"].includes(item.type)) {
      const speaker = item.type === "session.input_transcript.delta" ? "student" : "teacher";
      if (handsFree) {
        lastSpeech = handsFree.seconds();
        if (/[\p{L}\p{N}]/u.test(item.delta)) {
          waiting = false;
          stopPrompt?.();
          stopPrompt = undefined;
        }
      }
      dialogue.append(speaker, item.delta, item.start_ms, item.end_ms, handsFree ? stageAt(lastSpeech) : undefined);
      append(speaker, item.delta, item.start_ms, item.end_ms);
    }
  };

  try {
    microphone = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true } });
    if (signal.aborted) {
      microphone.getTracks().forEach(track => track.stop());
      return;
    }
    timer = window.setTimeout(fail, 30000);
    const track = microphone.getAudioTracks()[0];
    track.onended = () => { if (!signal.aborted) fail(); };
    peer.addTrack(track, microphone);
    await peer.setLocalDescription(await peer.createOffer());
    if (peer.iceGatheringState !== "complete" && !signal.aborted) {
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error("ICE")), 9000);
        function done() {
          if (peer.iceGatheringState !== "complete" && !signal.aborted) return;
          window.clearTimeout(timeout);
          peer.removeEventListener("icegatheringstatechange", done);
          signal.removeEventListener("abort", done);
          resolve();
        }
        peer.addEventListener("icegatheringstatechange", done);
        signal.addEventListener("abort", done);
        done();
      });
    }
    if (signal.aborted) return;
    const response = await fetch("/api/english", {
      method: "POST", signal, headers: { "Content-Type": "application/json", "X-Workspace-Owner": owner },
      body: JSON.stringify({ sdp: peer.localDescription?.sdp, lesson, level, scene, correction, selection, planDate, handsFreeAt: handsFree?.elapsed }),
    });
    const answer = await response.json();
    if (signal.aborted) return;
    if (!response.ok) return finish(answer.error || "No se pudo iniciar la llamada.");
    await peer.setRemoteDescription({ type: "answer", sdp: answer.sdp });
  } catch {
    if (!signal.aborted) finish(microphone ? "No se pudo conectar la llamada. Podés usar el modo por turnos."
      : "Revisá el permiso del micrófono para iniciar la charla.");
  }
}
