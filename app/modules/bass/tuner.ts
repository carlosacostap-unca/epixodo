import type { BassInput } from "./input";
import type { AudioBus } from "./context";
import type { Detection, Observation } from "./tracker";
import { pitch } from "./practice";

type Status = "off" | "disconnected" | "calibrating" | "unavailable" | "starting" | "playing" | "reference" | "failed";
type Reading = Detection | { status: Status; string?: number };
const modules = new WeakMap<BaseAudioContext, Promise<void>>();

export function analyze(source: MediaStreamAudioSourceNode, threshold: number, waitForQuiet: boolean,
  publish: (value: Observation | {status:"unavailable"}) => void) {
  const ctx = source.context;
  let worker: Worker | undefined;
  let tap: AudioWorkletNode | undefined;
  let closed = false;
  let lastFrame: number | undefined;
  function close() {
    if (closed) return;
    closed = true;
    window.clearInterval(watch);
    worker?.terminate();
    if (tap) {
      tap.port.postMessage(null);
      tap.onprocessorerror = null;
      // Disconnecting the input itself can already have removed all edges.
      try { source.disconnect(tap); } catch { /* source released */ }
      tap.disconnect();
    }
  }
  function fail() {
    if (closed) return;
    close();
    publish({ status: "unavailable" });
  }
  async function start() {
    if (!ctx.audioWorklet || typeof Worker === "undefined" || typeof AudioWorkletNode === "undefined") return fail();
    let loaded = modules.get(ctx);
    if (!loaded) {
      loaded = ctx.audioWorklet.addModule("/bass/analysis-tap.js");
      modules.set(ctx, loaded);
      loaded.catch(() => modules.delete(ctx));
    }
    await loaded;
    if (closed) return;
    worker = new Worker(new URL("./tuner.worker.ts", import.meta.url));
    tap = new AudioWorkletNode(ctx, "bass-analysis", {
      channelCountMode: "explicit", channelCount: 1, numberOfOutputs: 0,
    });
    worker.onerror = fail;
    worker.onmessageerror = fail;
    tap.onprocessorerror = fail;
    worker.onmessage = ({ data }: MessageEvent<Observation>) => {
      if (closed || ctx.currentTime - data.time > .3) return;
      lastFrame = ctx.currentTime;
      publish(data);
    };
    const { port1, port2 } = new MessageChannel();
    worker.postMessage({ port: port1, rate: ctx.sampleRate, threshold, waitForQuiet }, [port1]);
    tap.port.postMessage(port2, [port2]);
    source.connect(tap);
  }
  const started = ctx.currentTime;
  const watch = window.setInterval(() => {
    if (closed) return;
    const age = ctx.currentTime - (lastFrame ?? started);
    if (age > 5) fail();
    else if (lastFrame !== undefined && age > .3) publish({ status: "unstable", time: ctx.currentTime, at: ctx.currentTime });
  }, 200);
  void start().catch(fail);
  return close;
}

export function createTuner(input: BassInput, bus: AudioBus) {
  let reading: Reading = { status: "off" };
  const listeners = new Set<() => void>();
  function publish(next: Reading) {
    if (next.status !== "note" && next.status !== "reference" && next.status === reading.status) return;
    reading = next;
    listeners.forEach(fn => fn());
  }

  let active: MediaStreamAudioSourceNode | undefined;
  let release: (() => void) | undefined;
  let reference: OscillatorNode | undefined;
  let referenceSource: MediaStreamAudioSourceNode | undefined;
  let timer: number | undefined;
  let waitForQuiet = false;
  let enabled = false;
  function detach() {
    release?.();
    release = undefined;
    active = undefined;
  }

  function sync() {
    if (!enabled) return;
    const signal = input.analysis();
    if (reference) {
      if (referenceSource && signal?.source !== referenceSource) stopReference();
      return;
    }
    const calibrating = signal?.status === "noise" || signal?.status === "notes";
    if (!signal || calibrating || bus.playing()) {
      detach();
      if (bus.playing()) waitForQuiet = true;
      publish({ status: !signal ? "disconnected" : calibrating ? "calibrating" : "playing" });
    } else if (signal.source !== active) {
      detach();
      active = signal.source;
      publish({ status: "starting" });
      release = analyze(active, signal.threshold, waitForQuiet, publish);
      waitForQuiet = false;
    }
  }

  function stopReference() {
    if (!reference) return;
    window.clearTimeout(timer);
    reference.disconnect();
    reference.stop();
    reference = undefined;
    referenceSource = undefined;
    bus.release("reference");
    sync();
  }

  function play(string: number) {
    stopReference();
    detach();
    try {
      const ctx = bus.open("reference");
      const now = ctx.currentTime;
      const tone = ctx.createOscillator();
      reference = tone;
      referenceSource = input.analysis()?.source;
      // Quiet harmonics make the low E audible on small speakers.
      tone.type = "triangle";
      tone.frequency.value = pitch(string, 0).hz;
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(.2, now + .025);
      envelope.gain.setValueAtTime(.2, now + 1.15);
      envelope.gain.linearRampToValueAtTime(0, now + 1.35);
      tone.connect(envelope).connect(ctx.destination);
      tone.start(now);
      tone.stop(now + 1.36);
      waitForQuiet = true;
      publish({ status: "reference", string });
      timer = window.setTimeout(() => {
        const failed = ctx.state !== "running";
        stopReference();
        if (failed) publish({ status: "failed" });
      }, 1650);
    } catch {
      stopReference();
      bus.release("reference");
      publish({ status: "failed" });
    }
  }

  return {
    snapshot: () => reading,
    // Events live only for the current input and retain the audio clock.
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start() {
      enabled = true;
      const unsubscribe = input.subscribe(sync);
      const unwatch = bus.onPlayback(() => {
        if (bus.playing()) stopReference();
        sync();
      });
      sync();
      return () => {
        enabled = false;
        unsubscribe();
        unwatch();
        stopReference();
        detach();
        publish({ status: "off" });
      };
    },
    play, stopReference,
  };
}
export type BassTuner = ReturnType<typeof createTuner>;
