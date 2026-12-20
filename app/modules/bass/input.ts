import type { AudioBus } from "./context";

type Device = { id: string; name: string };
type Status = "off" | "requesting" | "choosing" | "connected" | "noise" | "notes" | "ready" | "error";
type Level = { rms: number; peak: number };
type InputState = {
  status: Status;
  devices: Device[];
  selected: string;
  active: string;
  error: string;
  issue: string;
  level: Level;
  output: Level;
  boost: number;
  extraDb: number;
  threshold: number;
  monitoring: boolean;
  volume: number;
  remaining: number;
  processing: boolean;
};

const initial: InputState = {
  status: "off", devices: [], selected: "", active: "", error: "", issue: "",
  level: { rms: 0, peak: 0 }, output: { rms: 0, peak: 0 }, boost: 1, extraDb: 0,
  threshold: 0, monitoring: false, volume: 15, remaining: 0, processing: false,
};

export function measure(samples: Float32Array): Level {
  let energy = 0, peak = 0;
  for (const value of samples) {
    energy += value * value;
    peak = Math.max(peak, Math.abs(value));
  }
  return { rms: Math.sqrt(energy / samples.length), peak };
}

// A static curve avoids adding look-ahead latency to live monitoring.
// Keep the signal linear up to 80% and round off unexpectedly loud attacks.
const headroom = 4;
const monitorCurve = Float32Array.from({ length: 8193 }, (_, i) => {
  const x = headroom * (i / 4096 - 1);
  if (Math.abs(x) <= 0.8) return x;
  return Math.sign(x) * (0.8 + 0.2 * Math.tanh((Math.abs(x) - 0.8) / 0.2));
});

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
  let monitor: GainNode | undefined;
  let limiter: WaveShaperNode | undefined;
  let output: AnalyserNode | undefined;
  let timer: number | undefined;
  let started = 0;
  let silence: Level[] = [], notes: Level[] = [];

  function release() {
    generation++;
    refreshId++;
    devices?.removeEventListener("devicechange", refresh);
    window.clearInterval(timer);
    if (monitor) monitor.gain.value = 0;
    monitor?.disconnect();
    limiter?.disconnect();
    limiter = undefined;
    output?.disconnect();
    output = undefined;
    source?.disconnect();
    analyser?.disconnect();
    stream?.getTracks().forEach(track => track.removeEventListener("ended", lost));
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
    const elapsed = ctx.currentTime - started;
    if (state.status === "noise") {
      silence.push(level);
      if (elapsed >= 2) {
        started = ctx.currentTime;
        update({ status: "notes", remaining: 5, level });
      } else update({ level, remaining: Math.ceil(2 - elapsed) });
    } else if (state.status === "notes") {
      notes.push(level);
      if (elapsed >= 5) {
        const result = calibrate(silence, notes);
        update({ ...result, status: result.issue ? "connected" : "ready", remaining: 0, level });
        silence = [];
        notes = [];
      } else update({ level, remaining: Math.ceil(5 - elapsed) });
    } else if (state.monitoring && output) {
      output.getFloatTimeDomainData(data);
      update({ level, output: measure(data) });
    } else update({ level });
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
      monitor = ctx.createGain();
      monitor.channelCount = 1;
      monitor.channelCountMode = "explicit";
      monitor.gain.value = 0;
      limiter = ctx.createWaveShaper();
      limiter.curve = monitorCurve;
      output = ctx.createAnalyser();
      output.fftSize = analyser.fftSize;
      source.connect(monitor).connect(limiter).connect(output).connect(ctx.destination);
      const data = new Float32Array(analyser.fftSize);
      timer = window.setInterval(() => sample(ctx, data), 65);
      update({ status: "connected", active: track.label || list.find(d => d.id === selected)?.name || "Entrada",
        processing: !!(settings.echoCancellation || settings.noiseSuppression || settings.autoGainControl) });
      void refresh();
    } catch (error) { if (operation === generation) fail(explain(error)); }
  }

  function listen(enabled: boolean, volume = state.volume, extraDb = state.extraDb) {
    if (!monitor) return;
    const gain = monitor.gain;
    const time = monitor.context.currentTime;
    gain.cancelScheduledValues(time);
    if (enabled) {
      if (monitor.context.state === "suspended") bus.open("input");
      const level = state.boost * (volume / 100) * 10 ** (extraDb / 20);
      gain.setTargetAtTime(level / headroom, time, 0.015);
    } else gain.setValueAtTime(0, time);
    update({ monitoring: enabled, volume, extraDb: enabled ? extraDb : 0, output: initial.output });
  }

  return {
    connect, disconnect, listen,
    // Local analysis consumers share this clean branch and the same clock.
    analysis: () => source && { source, time: source.context.currentTime, threshold: state.threshold, level: state.level, status: state.status },
    calibrate() {
      if (!source) return;
      listen(false, 15);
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
