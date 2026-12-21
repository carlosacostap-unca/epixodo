import type { AudioBus } from "./context";
import { createMonitor, defaults, limitingPeak, limits, type MonitorSettings, type Sound } from "./amplifier";

type Device = { id: string; name: string };
type Status = "off" | "requesting" | "choosing" | "connected" | "noise" | "notes" | "ready" | "error";
type Level = { rms: number; peak: number };
type InputState = MonitorSettings & {
  status: Status;
  devices: Device[];
  selected: string;
  active: string;
  error: string;
  issue: string;
  level: Level;
  output: Level;
  clipped: boolean;
  overloaded: boolean;
  monitorError: string;
  directOnly: boolean;
  timing: string;
  threshold: number;
  monitoring: boolean;
  remaining: number;
  processing: boolean;
};

const initial: InputState = {
  status: "off", devices: [], selected: "", active: "", error: "", issue: "",
  level: { rms: 0, peak: 0 }, output: { rms: 0, peak: 0 }, boost: 1, ...defaults,
  clipped: false, overloaded: false, monitorError: "", directOnly: false, timing: "", sound: "clean",
  threshold: 0, monitoring: false, remaining: 0, processing: false,
};

export function measure(samples: Float32Array): Level {
  let energy = 0, peak = 0;
  for (const value of samples) {
    energy += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  return { rms: Math.sqrt(energy / samples.length), peak };
}

export function calibrate(silence: Level[], notes: Level[]) {
  const noise = Math.sqrt(silence.reduce((sum, frame) => sum + frame.rms ** 2, 0) / Math.max(1, silence.length));
  const threshold = Math.max(0.005, noise * 10 ** (12 / 20));
  const peaks = notes.filter(frame => frame.rms >= threshold);
  let issue = "";
  if ([...silence, ...notes].filter(f => f.peak >= 0.98).length >= 2) {
    issue = "La entrada satura. Bajá el volumen del bajo o la ganancia de entrada.";
  } else if (noise > 0.04 || (noise > 0.002 && peaks.length < 4)) {
    issue = "Hay demasiado ruido de fondo. Apagá otras fuentes de sonido y repetí la prueba.";
  } else if (peaks.length < 4) {
    issue = "Señal muy baja. Revisá el cable y el volumen. Tocá Mi varias veces durante la prueba.";
  }
  // A passive instrument can be much quieter than a prerecorded example.
  // Compensate only the monitor, preserving headroom for stronger attacks.
  const maxPeak = Math.max(0.001, ...notes.map(frame => frame.peak));
  const boost = issue ? 1 : Math.max(1, Math.min(16, 0.55 / maxPeak));
  return { issue, threshold, boost };
}

function explain(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Permiso denegado. Habilitá el micrófono para este sitio y reintentá.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "No se encontró la entrada. Revisá el cable o elegí otro dispositivo.";
  if (name === "NotReadableError" || name === "AbortError") return "Entrada ocupada o inaccesible. Cerrá otras aplicaciones de audio y reintentá.";
  return "No se pudo abrir la entrada. Revisá los permisos y la configuración de sonido.";
}

function stopTracks(stream?: MediaStream) {
  stream?.getTracks().forEach(track => track.stop());
}

function timing(ctx: AudioContext, settings: MediaTrackSettings & { latency?: number }) {
  const parts = [ctx.sampleRate + " Hz"];
  for (const [name, seconds] of Object.entries({
    Entrada: settings.latency, Procesamiento: ctx.baseLatency, Salida: ctx.outputLatency,
  })) {
    if (seconds != null && seconds > 0) parts.push(name + " " + Math.round(seconds * 10000) / 10 + " ms");
  }
  return parts.join(" · ");
}

export function createInput(bus: AudioBus) {
  let state = initial;
  const listeners = new Set<() => void>();
  function update(values: Partial<InputState>) {
    state = { ...state, ...values };
    listeners.forEach(listener => listener());
  }

  let generation = 0;
  let refreshId = 0;
  let devices: MediaDevices | undefined;
  let stream: MediaStream | undefined;
  let source: MediaStreamAudioSourceNode | undefined;
  let analyser: AnalyserNode | undefined;
  let monitor: ReturnType<typeof createMonitor> | undefined;
  let clipUntil = 0, overloadUntil = 0;
  let timer: number | undefined;
  let started = 0;
  let silence: Level[] = [], notes: Level[] = [];

  function release() {
    generation++;
    refreshId++;
    devices?.removeEventListener("devicechange", refresh);
    window.clearInterval(timer);
    monitor?.close();
    clipUntil = overloadUntil = 0;
    source?.disconnect();
    analyser?.disconnect();
    stream?.getTracks().forEach(track => {
      track.removeEventListener("ended", lost);
      track.removeEventListener("mute", lost);
    });
    stopTracks(stream);
    stream = source = analyser = monitor = devices = undefined;
    silence = [];
    notes = [];
    bus.release("input");
  }

  function disconnect() { release(); update(initial); }
  function fail(error: string) {
    release();
    update({ ...initial, status: "error", error });
  }
  function lost() { fail("Se perdió la entrada. Reconectá el dispositivo y elegilo de nuevo."); }

  async function available(api: MediaDevices) {
    const inputs = (await api.enumerateDevices()).filter(d => d.kind === "audioinput" && d.deviceId);
    // Default aliases may silently follow another device when a cable is removed.
    return inputs.filter(d => d.deviceId !== "default" && d.deviceId !== "communications")
      .map((d, i) => ({ id: d.deviceId, name: d.label || "Entrada " + (i + 1) }));
  }

  async function refresh() {
    if (!devices) return;
    const id = ++refreshId;
    try {
      const list = await available(devices);
      if (id !== refreshId) return;
      if (state.selected && !list.some(d => d.id === state.selected)) return lost();
      update({ devices: list });
    } catch (error) { if (id === refreshId) fail(explain(error)); }
  }

  function sample(ctx: AudioContext, data: Float32Array<ArrayBuffer>) {
    if (!analyser) return;
    if (ctx.state !== "running") return fail("Se interrumpió la entrada de audio. Volvé a conectarla.");
    analyser.getFloatTimeDomainData(data);
    const level = measure(data);
    if (level.peak >= .98) clipUntil = ctx.currentTime + 1;
    const clipped = ctx.currentTime < clipUntil;
    const elapsed = ctx.currentTime - started;
    if (state.status === "noise") {
      silence.push(level);
      if (elapsed >= 2) {
        started = ctx.currentTime;
        update({ status: "notes", remaining: 5, level, clipped });
      } else update({ level, clipped, remaining: Math.ceil(2 - elapsed) });
    } else if (state.status === "notes") {
      notes.push(level);
      if (elapsed >= 5) {
        const result = calibrate(silence, notes);
        update({ ...result, status: result.issue ? "connected" : "ready", remaining: 0, level, clipped });
        silence = [];
        notes = [];
      } else update({ level, clipped, remaining: Math.ceil(5 - elapsed) });
    } else if (monitor) {
      monitor.collect();
      monitor.before.getFloatTimeDomainData(data);
      if (monitor.protected && measure(data).peak >= limitingPeak) overloadUntil = ctx.currentTime + 1;
      monitor.output.getFloatTimeDomainData(data);
      update({ level, clipped, output: measure(data), overloaded: ctx.currentTime < overloadUntil });
    } else update({ level, clipped });
  }

  async function connect(selected = "") {
    const list = selected ? state.devices : [];
    release();
    const operation = generation;
    if (!window.isSecureContext) return fail("Para conectar el bajo, abrí Epixodo por HTTPS o en localhost.");
    const api = navigator.mediaDevices;
    if (!api?.getUserMedia || !api.enumerateDevices) return fail("Este navegador no permite elegir entradas de audio. Probá otro navegador.");
    devices = api;
    update({ ...initial, status: "requesting", devices: list, selected });
    try {
      if (!selected) {
        let choices = await available(api);
        if (!choices.length || choices.every(d => /^Entrada \d+$/.test(d.name))) {
          if (operation !== generation) return;
          const discovery = await api.getUserMedia({ audio: true, video: false });
          try {
            if (operation !== generation) return;
            choices = await available(api);
          } finally { stopTracks(discovery); }
        }
        if (operation !== generation) return;
        if (!choices.length) return fail("No hay entradas disponibles. Conectá el cable USB o un micrófono y reintentá.");
        api.addEventListener("devicechange", refresh);
        update({ status: "choosing", devices: choices });
        return;
      }
      const ctx = bus.open("input");
      const acquired = await api.getUserMedia({
        video: false,
        audio: { deviceId: { exact: selected }, channelCount: { ideal: 1 },
          echoCancellation: { ideal: false }, noiseSuppression: { ideal: false }, autoGainControl: { ideal: false } },
      });
      if (operation !== generation) { stopTracks(acquired); return; }
      stream = acquired;
      const [track] = stream.getAudioTracks();
      const settings = track?.getSettings();
      if (!track || track.readyState !== "live" || settings.deviceId !== selected) {
        return fail("No se pudo confirmar la entrada elegida. Volvé a seleccionarla.");
      }
      track.addEventListener("ended", lost);
      track.addEventListener("mute", lost);
      api.addEventListener("devicechange", refresh);
      if (ctx.state !== "running") {
        await Promise.race([ctx.resume(), new Promise(resolve => window.setTimeout(resolve, 700))]);
        if (operation !== generation) return;
        if (String(ctx.state) !== "running") return fail("El navegador bloqueó el audio. Reintentá la conexión.");
      }
      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);
      const data = new Float32Array(analyser.fftSize);
      timer = window.setInterval(() => sample(ctx, data), 65);
      update({ status: "connected", timing: timing(ctx, settings),
        active: track.label || list.find(d => d.id === selected)?.name || "Entrada",
        processing: !!(settings.echoCancellation || settings.noiseSuppression || settings.autoGainControl) });
      void refresh();
    } catch (error) { if (operation === generation) fail(explain(error)); }
  }

  function mute(monitorError = "") {
    monitor?.close();
    monitor = undefined;
    overloadUntil = 0;
    update({ monitoring: false, volume: defaults.volume, extraDb: 0, output: initial.output,
      overloaded: false, directOnly: false, monitorError });
  }

  function configure(changes: Partial<MonitorSettings>, enable = false) {
    if (!source || (state.status !== "connected" && state.status !== "ready")) return;
    const settings = { ...state, ...changes };
    if (enable || monitor) {
      if (source.context.state !== "running") return lost();
      try {
        monitor ??= createMonitor(source);
        monitor.apply(settings);
      } catch {
        return mute(settings.sound === "direct"
          ? "No se pudo iniciar la escucha directa. Podés seguir practicando en silencio."
          : "No se pudo iniciar el amplificador. La salida se silenció. Podés activar la escucha directa.");
      }
    }
    update({ ...changes, monitoring: !!monitor, directOnly: monitor?.protected === false, monitorError: "" });
  }

  return {
    connect, disconnect, mute,
    recordingSource(processed: boolean) {
      if (!source || (state.status !== "connected" && state.status !== "ready")) return;
      if (!processed) return source;
      if (monitor?.protected && state.sound !== "direct" && state.volume > 0) return monitor.output;
    },
    enable(sound: Sound) { configure({ sound, volume: defaults.volume }, true); },
    selectSound(sound: Sound) { configure({ sound }); },
    adjust(key: keyof typeof defaults, value: number) {
      const [min, max] = limits[key];
      if (Number.isFinite(value)) configure({ [key]: Math.max(min, Math.min(max, value)) });
    },
    reset() {
      mute();
      update({ ...defaults, sound: "clean" });
    },
    // Local analysis consumers share this clean branch and the same clock.
    analysis: () => source && { source, time: source.context.currentTime, threshold: state.threshold, level: state.level, status: state.status },
    calibrate() {
      if (!source) return;
      mute();
      silence = [];
      notes = [];
      started = source.context.currentTime;
      update({ status: "noise", remaining: 2, issue: "", threshold: 0, boost: 1 });
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    snapshot: () => state,
  };
}
export type BassInput = ReturnType<typeof createInput>;
