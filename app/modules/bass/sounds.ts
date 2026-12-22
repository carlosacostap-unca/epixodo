import type { Band } from "./band";
import { bandOutput, createBandSound } from "./band-sound";
import { pitch } from "./practice";
import type { Note } from "./course";
import type { ScheduledStep } from "./sequence";

export const timbres = { clean: "Limpio", warm: "Cálido", funk: "Funk", pick: "Púa", slap: "Slap" };
export type Timbre = keyof typeof timbres;
export const initialMix = { bass:85, click:50, drums:25, guitar:55, keys:42 };
export type Mix = typeof initialMix;

const roots = ["E1", "A1", "D2", "G2", "C3", "E3", "G3"];
const midi = [28, 33, 38, 43, 48, 52, 55];
// Measured on the distributed renders: onset in milliseconds, tuning in cents.
const corrections = {
  finger: [[14,6],[16,4],[30,-1],[12,0],[7,-1],[6,-1],[5,-1]],
  pick: [[13,4],[10,3],[7,1],[16,2],[16,1],[13,1],[11,0]],
  slap: [[1,10],[2,6],[0,9],[0,11],[0,2],[0,1],[0,0]],
};

export function sampleFor(note: Note, sound: Timbre) {
  const attack = note.articulation === "slap" ? "slap" : sound === "pick" || sound === "slap" ? sound : "finger";
  const { hz } = pitch(note.string, note.fret);
  return bassSample(69 + 12 * Math.log2(hz / 440), attack);
}

export function bassSample(target: number, attack: keyof typeof corrections) {
  const hz = 440 * 2 ** ((target - 69) / 12);
  const i = midi.reduce((best, key, index) => Math.abs(key - target) < Math.abs(midi[best] - target) ? index : best, 0);
  const [ms, cents] = corrections[attack][i];
  return {
    url: "/bass/" + attack + "-" + roots[i] + ".mp3",
    rate: 2 ** ((target - midi[i] - cents / 100) / 12),
    offset: Math.max(0, ms - 1) / 1000,
    hz,
  };
}

const cache = new Map<string, AudioBuffer>();
export function cachedSample(url: string) { return cache.get(url); }

export async function loadSamples(context: BaseAudioContext, notes: Note[], sound: Timbre, signal: AbortSignal) {
  const urls = new Set(notes.map(note => sampleFor(note, sound).url));
  return loadSampleUrls(context, urls, signal);
}

export async function loadSampleUrls(context: BaseAudioContext, urls: Set<string>, signal: AbortSignal) {
  const loaded = await Promise.all([...urls].map(async url => {
    if (cache.has(url)) return true;
    try {
      const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) });
      if (!response.ok) return false;
      const buffer = await context.decodeAudioData(await response.arrayBuffer());
      if (signal.aborted) return false;
      cache.set(url, buffer);
      return true;
    } catch { return false; }
  }));
  return loaded.every(Boolean);
}

function channel(context: BaseAudioContext, level: number, dest: AudioNode = context.destination) {
  const gain = context.createGain();
  gain.gain.value = level / 100;
  gain.connect(dest);
  return gain;
}

export function createVoices(context: BaseAudioContext, mix: Mix, band?: Band) {
  const bus = band && bandOutput(context);
  const part = (level: number) => channel(context,level,bus?.gain);
  const output = { bass:part(mix.bass), click:channel(context,mix.click), drums:part(mix.drums),
    guitar:part(mix.guitar), keys:part(mix.keys) };
  const accompany = band && createBandSound(context,band,output,voice);
  const sources = new Set<AudioScheduledSourceNode>();
  let noise: AudioBuffer | undefined;

  function voice(source: AudioBufferSourceNode | OscillatorNode, dest: AudioNode, time: number,
    seconds: number, volume: number, offset = 0, decay = true) {
    const envelope = context.createGain();
    const end = time + seconds;
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume, time + 0.002);
    if (decay) envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    else {
      envelope.gain.setValueAtTime(volume, end - 0.018);
      envelope.gain.linearRampToValueAtTime(0, end);
    }
    source.connect(envelope).connect(dest);
    sources.add(source);
    source.onended = () => { sources.delete(source); source.disconnect(); envelope.disconnect(); };
    if ("buffer" in source) source.start(time, offset);
    else source.start(time);
    source.stop(end);
    return () => { source.disconnect(); source.stop(); sources.delete(source); };
  }

  function sine(hz: number, dest: AudioNode, time: number, duration: number, volume: number, sweep?: number) {
    const osc = context.createOscillator();
    osc.frequency.setValueAtTime(hz, time);
    if (sweep) osc.frequency.exponentialRampToValueAtTime(sweep, time + 0.085);
    return voice(osc, dest, time, duration, volume);
  }

  function bass(note: Note, sound: Timbre, time: number, duration: number) {
    const { url, rate, hz, offset } = sampleFor(note, sound);
    const buffer = cache.get(url);
    const level = note.accent ? 1.3 : 1;
    // Change pitch on a single voice so a slide or legato never reattacks.
    function bend(parameter: AudioParam, base: number) {
      if (note.target === undefined) return;
      const target = base * 2 ** ((note.target - note.fret) / 12);
      const cell = duration / (note.span ?? 1);
      parameter.setValueAtTime(base,time + cell * .15);
      if (note.articulation === "s") parameter.exponentialRampToValueAtTime(target,time + cell * .7);
      else parameter.setValueAtTime(target,time + cell / 2);
    }
    if (!buffer || (note.span && (buffer.duration - offset) / rate < duration)) {
      const harmonics = note.articulation === "slap" ? [1,2,3,6,9] : [1,2,3];
      return harmonics.map(n => {
        const osc = context.createOscillator();
        osc.frequency.setValueAtTime(hz*n,time);
        bend(osc.frequency,hz*n);
        return voice(osc, output.bass, time, duration, level * .18 / n, 0, n > 1);
      });
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    bend(source.playbackRate,rate);
    let dest: AudioNode = output.bass;
    if (sound === "warm" || sound === "funk") {
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(sound === "funk" ? 2100 : 420, time);
      if (sound === "funk") {
        filter.Q.value = 6;
        filter.frequency.exponentialRampToValueAtTime(310, time + Math.min(0.2, duration));
      }
      filter.connect(dest);
      dest = filter;
    }
    return [voice(source, dest, time, duration, 1.8 * level, offset, false)];
  }

  function percussion(time: number, beat: number) {
    const kick = beat % 2 === 0;
    noise ??= context.createBuffer(1, Math.ceil(context.sampleRate * 0.14), context.sampleRate);
    const samples = noise.getChannelData(0);
    if (!samples[0]) for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = kick ? "highpass" : "bandpass";
    filter.frequency.value = kick ? 6800 : 2200;
    filter.connect(output.drums);
    return [
      voice(source, filter, time, kick ? 0.05 : 0.14, kick ? 0.1 : 0.32),
      sine(kick ? 145 : 205, output.drums, time, kick ? 0.22 : 0.09, 0.35, kick ? 48 : 155),
    ];
  }

  return {
    bass,
    schedule(event: ScheduledStep, sound: Timbre, standalone: boolean) {
      const { beat, time, duration, note, bar } = event;
      const cancel = note && !note.hold ? bass(note, sound, time, duration * (note.span ?? 1)) : [];
      if (accompany && bar >= 0 && !standalone) cancel.push(...accompany(event));
      if (Number.isInteger(beat)) {
        cancel.push(sine(beat ? 820 : 1350, output.click, time, 0.055, beat ? 0.16 : 0.25));
        if (!accompany && bar >= 0 && !standalone) cancel.push(...percussion(time, beat));
      }
      return () => cancel.forEach(stop => stop());
    },
    silenceBand(mute: boolean) {
      bus?.gain.gain.setTargetAtTime(mute ? 0 : .58,context.currentTime,.005);
    },
    volume(key: keyof Mix, level: number) {
      output[key].gain.setTargetAtTime(level / 100, context.currentTime, 0.005);
    },
    stop() {
      for (const source of sources) { source.disconnect(); source.stop(); }
      sources.clear();
      bus?.stop();
      for (const node of Object.values(output)) node.disconnect();
    },
  };
}
