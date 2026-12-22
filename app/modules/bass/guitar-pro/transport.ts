import type { AudioBus } from "../context";
import type { Hit, PerformancePlan, Region } from "./performance";
import { createScoreSynth, initialScoreMix, prepareBass, type ScoreMix } from "./synth";

export type ScorePosition = {
  pieceId: string; revision: number; track: number | null; part: number | null; variant: "original";
  generation: number; visit: number; ms: number; speed: number; lap: number; count: number;
  state: "idle" | "loading" | "counting" | "playing" | "paused" | "ended";
  message: string; fallback: boolean;
};
const blocked = "Se interrumpió el audio. Revisá la salida del navegador y pulsá Retomar.";
const browser = {
  prepare: prepareBass, synth: createScoreSynth,
  watch(fn: () => void) {
    const timer = setInterval(fn, 25);
    return () => clearInterval(timer);
  },
};

export function scoreTransport(plan: PerformancePlan, bus: AudioBus, driver = browser) {
  const { piece, starts } = plan;
  const listeners = new Set<() => void>();
  let region: Region = { first: 0, last: starts.length - 1, repeat: false, countIn: false };
  let bounds = plan.region(region);
  let mix = initialScoreMix(plan);
  let previousMix: ScoreMix | undefined;
  let metronome = false;
  let position: ScorePosition = {
    pieceId: piece.id, revision: piece.revision, variant: "original", part: piece.selected,
    track: piece.selected === null ? null : piece.parts[piece.selected].track,
    generation: 0, ms: 0, visit: 0, speed: 1, lap: 1, count: 0, state: "idle", message: "", fallback: false,
  };
  let ctx: AudioContext | undefined;
  let synth: ReturnType<typeof createScoreSynth> | undefined;
  let request: AbortController | undefined;
  let unwatch: (() => void) | undefined;
  let generation = 0, anchor = 0, origin = 0, scheduled = 0, firstLap = 1;
  let resumeAt = 0, restore = true, lateMs = 0;

  function publish(patch: Partial<ScorePosition>) {
    position = { ...position, ...patch, generation };
    listeners.forEach(fn => fn());
  }
  // The audio clock is in seconds. Scheduling uses unwrapped original ms,
  // folding at loop boundaries only when looking up and publishing music.
  function now() {
    return origin + Math.max(0, ctx!.currentTime - anchor) * position.speed * 1000;
  }
  function cursor(time: number) {
    const loops = region.repeat && time >= bounds.end ? Math.floor((time - bounds.start) / bounds.length) : 0;
    const ms = Math.max(bounds.start, Math.min(bounds.end, time - loops * bounds.length));
    const count = Math.max(0, Math.ceil((bounds.start - time) / bounds.beat));
    return { ms, count, lap: firstLap + loops, visit: Math.min(region.last,plan.visitAt(ms)) };
  }
  function release() {
    generation++;
    request?.abort();
    request = undefined;
    unwatch?.();
    unwatch = undefined;
    ctx?.removeEventListener("statechange", checkOutput);
    synth?.dispose();
    synth = undefined;
    if (ctx) bus.release("score");
    ctx = undefined;
  }
  function pause(message = "") {
    if (!request) return;
    const current = synth ? now() : resumeAt;
    const next = synth ? cursor(current) : position;
    resumeAt = current < bounds.start ? current : next.ms;
    release();
    publish({ ...next, state: "paused", message });
  }
  function checkOutput() {
    if (ctx && ctx.state !== "running") pause(blocked);
  }
  function stop() {
    release();
    resumeAt = bounds.start;
    publish({ state: "idle", ms: resumeAt, visit: region.first, lap: 1, count: 0, message: "" });
  }

  function schedule(from: number, until: number, cycle: number) {
    const rate = position.speed * 1000;
    function send(hit: Hit) {
      const start = Math.max(from,hit.start);
      const desired = anchor + (start + cycle - origin) / rate;
      const at = Math.max(desired, ctx!.currentTime);
      const duration = anchor + (Math.min(hit.end,bounds.end) + cycle - origin) / rate - at;
      if (duration <= 0) return;
      lateMs = Math.max(lateMs, (at - desired) * 1000);
      synth!.play({ hit, at, duration, offset: (start - hit.start) / rate + at - desired,
        continuation: start > hit.start });
    }
    if (from < bounds.start) {
      for (let i = bounds.count; i > 0; i--) {
        const time = bounds.start - i * bounds.beat;
        if (time >= from && time < until) send(plan.click(time, i === bounds.count));
      }
      from = bounds.start;
    }
    if (from < until) {
      plan.windowOfMusic(from,until,restore,metronome,send);
      restore = false;
    }
  }

  function tick() {
    if (!ctx || !synth) return;
    if (ctx.state !== "running") return pause(blocked);
    const time = now();
    const next = cursor(time);
    if (!region.repeat && time >= bounds.end) {
      release();
      resumeAt = bounds.start;
      return publish({ ...next, state: "ended" });
    }
    try {
      // Skip missed windows after a stalled tab instead of playing a burst.
      if (scheduled < time - 30 * position.speed) { scheduled = time; restore = true; }
      const horizon = time + 125 * position.speed;
      while (scheduled < horizon) {
        const cycle = scheduled < bounds.end ? 0 : Math.floor((scheduled - bounds.start) / bounds.length) * bounds.length;
        if (cycle && !region.repeat) break;
        const from = scheduled - cycle;
        if (from === bounds.start) restore = true;
        const to = Math.min(bounds.end + cycle, horizon);
        schedule(from, to - cycle, cycle);
        scheduled = to;
      }
      publish({ ...next, state: next.count ? "counting" : "playing" });
    } catch { pause(blocked); }
  }
  function arm(from: number, lap: number, delay: number) {
    generation++;
    const token = generation;
    unwatch?.();
    synth!.silence();
    firstLap = lap;
    origin = scheduled = from;
    anchor = ctx!.currentTime + delay;
    restore = true;
    unwatch = driver.watch(() => { if (generation === token) tick(); });
    tick();
  }

  async function play() {
    if (request) return;
    const fresh = position.state === "idle" || position.state === "ended";
    if (fresh) resumeAt = bounds.start - (region.countIn ? bounds.count * bounds.beat : 0);
    if (resumeAt >= bounds.end) resumeAt = bounds.start;
    generation++;
    request = new AbortController();
    const { signal } = request;
    lateMs = 0;
    publish({ state: "loading", message: "", fallback: false,
      ...(fresh ? { ms: bounds.start, visit: region.first, lap: 1, count: 0 } : {}) });
    try {
      const context = bus.open("score");
      ctx = context;
      if (context.state !== "running") {
        await Promise.race([context.resume(), new Promise(resolve => setTimeout(resolve, 800))]);
      }
      if (signal.aborted) return;
      if (context.state !== "running") return pause(blocked);
      context.addEventListener("statechange", checkOutput);
      const loaded = await driver.prepare(context, plan, signal);
      if (signal.aborted) return;
      if (context.state !== "running") return pause(blocked);
      synth = driver.synth(context,mix);
      position = { ...position, fallback: !loaded };
      arm(resumeAt, position.lap, .04);
    } catch { if (!signal.aborted) pause(blocked); }
  }

  function rebase(speed: number, jump?: number, leaveLoop = false) {
    const time = synth ? now() : resumeAt;
    const current = synth ? cursor(time) : position;
    const ms = jump ?? (time < bounds.start ? time : current.ms);
    if (leaveLoop) {
      region = { ...region, repeat: false, last: starts.length - 1 };
      bounds = plan.region(region);
    }
    resumeAt = ms;
    position = { ...position, speed };
    if (synth) arm(ms,current.lap,0);
    else {
      generation++;
      const state = position.state === "loading" ? "loading" : jump !== undefined ? "paused" : position.state;
      publish(jump !== undefined ? { state, ms, visit: plan.visitAt(ms), count: 0 } : {state});
    }
  }
  function setMix(next: ScoreMix) {
    mix = next;
    synth?.update(mix);
    publish({});
  }
  function restoreMix() {
    const saved = previousMix;
    previousMix = undefined;
    setMix(saved ?? mix);
  }
  return {
    snapshot: () => position,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    connect() {
      const remove = bus.onScoreInterrupt(() => pause());
      return () => { remove(); release(); };
    },
    play, pause: () => pause(), stop,
    maxLatenessMs: () => lateMs,
    range: () => region,
    setRange(next: Region) {
      const valid = plan.region(next);
      region = { ...next };
      bounds = valid;
      stop();
    },
    repeat(value: boolean) {
      if (region.repeat === value) return;
      if (!value && request) {
        rebase(position.speed, undefined, true);
      } else {
        region = { ...region, repeat: value };
        publish({});
      }
    },
    seek(ms: number) {
      if (Number.isFinite(ms) && ms >= bounds.start && ms < bounds.end) rebase(position.speed,ms);
    },
    speed(value: number) {
      if (value >= .5 && value <= 1.5 && value !== position.speed) rebase(value);
    },
    metronome: () => metronome,
    toggleClick() { metronome = !metronome; publish({}); },
    mix: () => mix,
    setMix,
    select(part: number | null) {
      if (position.part === part) return;
      position = { ...position, part, track: part === null ? null : piece.parts[part].track };
      restoreMix();
    },
    toggleBass() {
      if (position.track === null) return;
      if (previousMix) return restoreMix();
      previousMix = mix;
      setMix({ ...mix, solo: null, without: position.track });
    },
  };
}
export type ScoreTransport = ReturnType<typeof scoreTransport>;
