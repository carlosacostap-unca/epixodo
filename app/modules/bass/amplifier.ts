export type Sound = "direct" | "clean" | "drive";
export const defaults = {
  gain: 0, bass: 0, middle: 0, treble: 0, compression: 0, volume: 15, extraDb: 0,
};
type Controls = typeof defaults;
export type MonitorSettings = Controls & { sound: Sound; boost: number };
export const limits: Record<keyof Controls, [number, number]> = {
  gain: [-12, 18], bass: [-12, 12], middle: [-12, 12], treble: [-12, 12],
  compression: [0, 100], volume: [0, 100], extraDb: [0, 12],
};

const amplitude = (db: number) => 10 ** (db / 20);
const fade = .009;
const headroom = 4;
export const limitingPeak = .8 / headroom;
// Static limiting keeps direct monitoring free of look-ahead delay.
const limit = Float32Array.from({ length: 8193 }, (_, i) => {
  const x = headroom * (i / 4096 - 1);
  if (Math.abs(x) <= .8) return x;
  return Math.sign(x) * (.8 + .2 * Math.tanh((Math.abs(x) - .8) / .2));
});
// Unity slope for quiet notes, with level compensation as the drive increases.
const drive = Float32Array.from({ length: 8193 }, (_, i) => Math.tanh(3 * (i / 4096 - 1)) / 3);

function route(context: BaseAudioContext, settings: MonitorSettings) {
  const input = context.createGain();
  input.channelCount = 1;
  input.channelCountMode = "explicit";
  const gate = context.createGain();
  gate.gain.value = 0;
  let tail: AudioNode = input;
  const nodes: AudioNode[] = [input];
  function append<T extends AudioNode>(node: T) {
    nodes.push(node);
    tail.connect(node);
    tail = node;
    return node;
  }
  function band(type: BiquadFilterType, hz: number) {
    const filter = append(context.createBiquadFilter());
    filter.type = type;
    filter.frequency.value = hz;
    return filter.gain;
  }
  const { sound } = settings;
  const compressed = sound !== "direct" && settings.compression > 0;
  if (sound === "drive") append(context.createWaveShaper()).curve = drive;
  const eq = sound === "direct" ? null : {
    bass: band("lowshelf", 110), middle: band("peaking", 550), treble: band("highshelf", 2500),
  };
  const compressor = compressed ? append(context.createDynamicsCompressor()) : null;
  if (compressor) {
    compressor.attack.value = .006;
    compressor.release.value = .15;
    compressor.knee.value = 10;
  }
  append(gate);
  function adjust(values: MonitorSettings, initial = false) {
    function change(param: AudioParam, value: number) {
      if (initial) param.value = value;
      else param.setTargetAtTime(value, context.currentTime, .012);
    }
    change(input.gain, values.boost * amplitude(eq ? values.gain : values.extraDb));
    if (eq) {
      change(eq.bass, values.bass);
      change(eq.middle, values.middle);
      change(eq.treble, values.treble);
    }
    if (compressor) {
      change(compressor.threshold, -6 - .24 * values.compression);
      change(compressor.ratio, 1 + .07 * values.compression);
    }
  }
  adjust(settings, true);
  return { input, gate, sound, compressed, adjust, nodes };
}

type Route = ReturnType<typeof route>;

// One output for every sound. Only the instrument connects to this graph.
export function createMonitor(source: AudioNode) {
  const context = source.context;
  const master = context.createGain();
  master.gain.value = 0;
  let limiter: WaveShaperNode | undefined;
  try {
    const shaper = context.createWaveShaper();
    shaper.curve = limit;
    limiter = shaper;
  } catch {
    // Without peak protection only the unboosted, direct signal is allowed.
  }
  const before = context.createAnalyser();
  const output = context.createAnalyser();
  before.fftSize = output.fftSize = 4096;
  master.connect(before);
  if (limiter) {
    before.connect(limiter);
    limiter.connect(output);
  } else before.connect(output);
  output.connect(context.destination);
  let active: Route | undefined;
  const retiring = new Map<Route, number>();

  function remove(path: Route) {
    path.gate.gain.cancelScheduledValues(0);
    path.gate.gain.value = 0;
    source.disconnect(path.input);
    for (const node of path.nodes) node.disconnect();
    retiring.delete(path);
  }

  function apply(settings: MonitorSettings) {
    const { sound, volume, compression } = settings;
    if (!limiter && sound !== "direct") throw new Error("Limiter unavailable");
    if (!limiter) settings = { ...settings, boost: 1, extraDb: 0 };
    const target = volume / 100 / (limiter ? headroom : 1);
    if (active && sound === active.sound && active.compressed === (sound !== "direct" && compression > 0)) {
      active.adjust(settings);
      master.gain.setTargetAtTime(target, context.currentTime, .012);
      return;
    }
    // Fade through silence on the audio clock. A rapid second switch cancels
    // the pending rise, so even paths with different latencies never sum.
    const next = route(context, settings);
    next.gate.connect(master);
    source.connect(next.input);
    const now = context.currentTime;
    const start = active ? now + fade : now;
    if (active) {
      const gain = active.gate.gain;
      const level = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(level, now);
      gain.linearRampToValueAtTime(0, start);
      retiring.set(active, start);
    }
    active = next;
    master.gain.setTargetAtTime(target, now, .012);
    next.gate.gain.setValueAtTime(0, start);
    next.gate.gain.linearRampToValueAtTime(1, start + fade);
  }

  return {
    apply, before, output, protected: !!limiter,
    collect() {
      for (const [path, end] of retiring) if (context.currentTime >= end) remove(path);
    },
    close() {
      master.gain.cancelScheduledValues(0);
      master.gain.value = 0;
      output.disconnect();
      master.disconnect();
      before.disconnect();
      limiter?.disconnect();
      if (active) remove(active);
      for (const path of retiring.keys()) remove(path);
      active = undefined;
    },
  };
}
