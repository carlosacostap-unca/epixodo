import type { AudioBus } from "./context";
import type { Position } from "./course";
import { clickSteps, transport, type ScheduledStep, type Step } from "./sequence";
import { createVoices, initialMix, loadSamples, type Mix, type Timbre } from "./sounds";

type Run = { steps: Step[]; bpm: number; repeat: boolean; countIn: boolean; standalone?: boolean };
export type Playback = {
  state: "idle" | "loading" | "playing" | "paused";
  standalone: boolean;
  event?: ScheduledStep;
};
export const idle: Playback = { state: "idle", standalone: false };

export function createPlayer(bus: AudioBus, display: (state: Playback) => void, message: (value: string) => void) {
  let run: Run | undefined;
  let clock: ReturnType<typeof transport> | undefined;
  let voices: ReturnType<typeof createVoices> | undefined;
  let preview: ReturnType<typeof createVoices> | undefined;
  let request: AbortController | undefined;
  let previewRequest: AbortController | undefined;
  let previewTimer: number | undefined;
  let timer: number | undefined;
  let cursor = 0;
  let sound: Timbre = "clean";
  const mix = { ...initialMix };
  let now = () => performance.now() / 1000;

  function stopPreview() {
    previewRequest?.abort();
    window.clearTimeout(previewTimer);
    preview?.stop();
    preview = undefined;
    bus.release("preview");
  }

  function halt() {
    request?.abort();
    window.clearInterval(timer);
    voices?.stop();
    voices = undefined;
    clock = undefined;
    bus.release("player");
  }

  function stop() {
    halt();
    run = undefined;
    cursor = 0;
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
    if (!resume) cursor = options.countIn ? -4 : 0;
    const standalone = !!options.standalone;
    request = new AbortController();
    const { signal } = request;
    display({ state: "loading", standalone });
    message("");
    const ctx = await ready("player", options.steps.flatMap(s => s.note ? [s.note] : []), signal);
    if (signal.aborted) return;
    now = ctx ? () => ctx.currentTime : () => performance.now() / 1000;
    if (ctx) voices = createVoices(ctx, mix);
    clock = transport(options.steps, now() + 0.025, cursor, options.bpm, options.repeat,
      event => voices?.schedule(event, sound, standalone) ?? (() => {}),
      event => display({ state: "playing", standalone, event }));
    timer = window.setInterval(() => {
      if (ctx && ctx.state !== "running") {
        stop();
        message("El navegador interrumpió el audio. Volvé a iniciar la reproducción.");
      } else if (!clock?.tick(now())) stop();
    }, 15);
    clock.tick(now());
  }

  return {
    play, stop, stopPreview,
    metronome(bpm: number) { return play({ steps: clickSteps, bpm, repeat: true, countIn: false, standalone: true }); },
    pause() {
      if (!run || !clock) return;
      cursor = clock.cursor();
      halt();
      display({ state: "paused", standalone: false });
    },
    resume() { if (run) return play(run, true); },
    tempo(bpm: number) {
      if (run) run.bpm = bpm;
      clock?.tempo(bpm, now());
    },
    loop(repeat: boolean) {
      if (run && !run.standalone) { run.repeat = repeat; clock?.loop(repeat, now()); }
    },
    timbre(value: Timbre) {
      stopPreview();
      sound = value;
      if (run && !run.standalone) stop();
    },
    volume(key: keyof Mix, value: number) {
      mix[key] = value;
      voices?.volume(key, value);
      preview?.volume(key, value);
    },
    async note(note: Position) {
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
