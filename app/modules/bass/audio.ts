import type { Band } from "./band";
import type { Capture } from "./recording/capture";
import type { Lesson } from "./course";
import type { AudioBus } from "./context";
import type { Position } from "./course";
import { clickSteps, transport, type TransportEvent, type Step } from "./sequence";
import { createVoices, initialMix, loadSamples, type Mix, type Timbre } from "./sounds";

export type Guide = {
  calibration: boolean;
  tail: number;
  begin: (downbeat: number, audio: boolean) => void;
  end: (complete: boolean) => void;
};
type Run = { steps: Step[]; bpm: number; repeat: boolean; countIn: boolean; standalone?: boolean; guide?: Guide; band?: Band; reference?: boolean; lesson?: Lesson };
export type Playback = {
  state: "idle" | "loading" | "playing" | "paused";
  standalone: boolean;
  event?: TransportEvent;
};
export const idle: Playback = { state: "idle", standalone: false };

export function createPlayer(bus: AudioBus, display: (state: Playback) => void, message: (value: string) => void, capture?: Capture) {
  let run: Run | undefined;
  let clock: ReturnType<typeof transport> | undefined;
  let voices: ReturnType<typeof createVoices> | undefined;
  let preview: ReturnType<typeof createVoices> | undefined;
  let request: AbortController | undefined;
  let previewRequest: AbortController | undefined;
  let previewTimer: number | undefined;
  let timer: number | undefined;
  let cursor = 0;
  let paused: ReturnType<ReturnType<typeof transport>["position"]>;
  let sound: Timbre = "clean";
  const mix = { ...initialMix };
  let muted = false;
  let now = () => performance.now() / 1000;

  function stopPreview() {
    previewRequest?.abort();
    window.clearTimeout(previewTimer);
    preview?.stop();
    preview = undefined;
    bus.release("preview");
  }

  function halt() {
    const guide = run?.guide;
    if (guide) run = undefined;
    request?.abort();
    window.clearInterval(timer);
    voices?.stop();
    voices = undefined;
    clock = undefined;
    guide?.end(false);
    bus.release("player");
  }

  function stop() {
    if (run) capture?.stop("Se detuvo la reproducción.");
    halt();
    run = undefined;
    cursor = 0;
    paused = undefined;
    display(idle);
    message("");
  }

  async function ready(client: "preview" | "player", notes: Position[], signal: AbortSignal) {
    try {
      const ctx = bus.open(client);
      const samples = loadSamples(ctx, notes, sound, signal);
      if (ctx.state !== "running") {
        await Promise.race([ctx.resume(), new Promise(resolve => window.setTimeout(resolve, 550))]);
      }
      if (signal.aborted) return;
      if (ctx.state !== "running") throw new Error("suspended");
      const loaded = await samples;
      if (!signal.aborted && !loaded) message("No se pudo cargar una muestra. Usamos sonido sintetizado.");
      return ctx;
    } catch {
      if (!signal.aborted) message("No hay sonido disponible. Seguí el pulso visual.");
    }
  }

  async function play(options: Run, resume = false) {
    halt();
    run = options;
    if (!resume) {
      cursor = options.countIn ? -4 : 0;
      paused = undefined;
    }
    const standalone = !!options.standalone;
    request = new AbortController();
    const { signal } = request;
    display({ state: "loading", standalone });
    message("");
    const guide = options.guide;
    // Free band can unmute its reference mid-song. Guided practice only
    // needs the notes in the visual transport, never in the audio graph.
    const silentLine = !!guide || (options.reference === false && !options.band?.free);
    const ctx = await ready("player", silentLine ? [] : options.steps.flatMap(s => s.note && !s.note.hold ? [s.note] : []), signal);
    if (signal.aborted) return;
    now = ctx ? () => ctx.currentTime : () => performance.now() / 1000;
    const band = standalone || guide?.calibration || (guide && options.band?.free) ? undefined : options.band;
    if (ctx) {
      voices = createVoices(ctx, {
        ...mix, click:guide && !band ? mix.click || 50 : mix.click,
        bass:guide || options.reference === false ? 0 : mix.bass,
      },band);
      if (muted) voices.silenceBand(true);
    }
    const start = now() + .025;
    if (ctx && options.lesson && !resume) {
      const { id, version } = options.lesson;
      capture?.mark({id,version,bpm:options.bpm,first:options.steps[0].bar,last:options.steps.at(-1)!.bar,
        offset:start+(options.countIn ? 240/options.bpm : 0)});
    }
    guide?.begin(start + 240/options.bpm, !!ctx);
    if (signal.aborted) return;
    let endedAt: number | undefined;
    clock = transport(options.steps, start, cursor, options.bpm, options.repeat,
      event => voices?.schedule(silentLine ? {...event,note:null} : event, sound, standalone || !!guide?.calibration) ?? (() => {}),
      event => display({ state: "playing", standalone, event }), paused?.event.turn, !!band);
    paused = undefined;
    timer = window.setInterval(() => {
      if (ctx && ctx.state !== "running") {
        stop();
        message("El navegador interrumpió el audio. Volvé a iniciar la reproducción.");
      } else if (!clock?.tick(now())) {
        endedAt ??= now();
        if (guide && now() < endedAt + guide.tail) return;
        run = undefined;
        stop();
        guide?.end(true);
      }
    }, 15);
    clock.tick(now());
  }

  return {
    play, stop, stopPreview,
    position: () => clock?.position(now()) ?? paused,
    interruptGuide() { if (run?.guide) stop(); },
    metronome(bpm: number) { return play({ steps: clickSteps, bpm, repeat: true, countIn: false, standalone: true }); },
    pause() {
      capture?.stop("Pausaste la reproducción.");
      if (run?.guide) return stop();
      if (!run || !clock) return;
      paused = clock.position(now());
      cursor = paused?.event.index ?? clock.cursor();
      // A continuation cannot sound on its own after stopping the source.
      while (cursor > 0 && run.steps[cursor]?.note?.hold) cursor--;
      halt();
      display({ state: "paused", standalone: false, event: paused?.event });
    },
    resume() { if (run) return play(run, true); },
    tempo(bpm: number) {
      if (run && bpm!==run.bpm) capture?.invalidate();
      if (run?.guide) return stop();
      if (run) run.bpm = bpm;
      clock?.tempo(bpm, now());
    },
    loop(repeat: boolean) {
      if (run?.guide) return stop();
      if (run && !run.standalone) { run.repeat = repeat; clock?.loop(repeat, now()); }
    },
    timbre(value: Timbre) {
      stopPreview();
      sound = value;
      if (run && !run.standalone) stop();
    },
    silenceBand(value: boolean) {
      muted = value;
      voices?.silenceBand(muted);
    },
    reference(value: boolean) {
      if (!run?.band?.free || run.guide) return;
      run.reference = value;
      voices?.volume("bass",value ? mix.bass : 0);
    },
    volume(key: keyof Mix, value: number) {
      mix[key] = value;
      if (key !== "bass" || (!run?.guide && run?.reference !== false)) voices?.volume(key, value);
      preview?.volume(key, value);
    },
    async note(note: Position) {
      if (run?.guide) stop();
      stopPreview();
      previewRequest = new AbortController();
      const { signal } = previewRequest;
      const ctx = await ready("preview", [note], signal);
      if (signal.aborted) return;
      if (!ctx) { stopPreview(); return; }
      preview = createVoices(ctx, mix);
      preview.bass(note, sound, ctx.currentTime, 1.7);
      previewTimer = window.setTimeout(stopPreview, 1800);
    },
  };
}
