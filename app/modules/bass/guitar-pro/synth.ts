import { bandOutput } from "../band-sound";
import { bassSample, cachedSample, loadSampleUrls } from "../sounds";
import { noteAt } from "../practice";
import { instrument, type Cue, type PerformancePlan } from "./performance";

export type Channel = { volume: number; muted: boolean };
export type ScoreMix = {
  master: number; click: number; solo: number | null; without: number | null;
  channels: Record<number, Channel>;
};

export function initialScoreMix(plan: PerformancePlan): ScoreMix {
  return { master: 80, click: 55, solo: null, without: null,
    channels: Object.fromEntries(plan.tracks.map(p => [p.track,
      { volume: instrument(p) === "bass" ? 85 : 65, muted: false }])) };
}

// Both audition modes are overlays. The underlying solo, mutes and faders
// are never overwritten when temporarily removing the confirmed bass.
export function level(mix: ScoreMix, track: number) {
  const channel = mix.channels[track];
  const audible = mix.without !== null ? track !== mix.without && !channel.muted :
    mix.solo !== null ? mix.solo === track : !channel.muted;
  return audible ? channel.volume / 100 : 0;
}

export async function prepareBass(context: BaseAudioContext, plan: PerformancePlan, signal: AbortSignal) {
  const urls = new Set<string>();
  const seen = new Set<string>();
  for (const hit of plan.hits) {
    if (hit.sound !== "bass") continue;
    const key = hit.pick + hit.midi;
    if (seen.has(key)) continue;
    seen.add(key);
    urls.add(bassSample(hit.midi, hit.pick).url);
  }
  return loadSampleUrls(context, urls, signal);
}

export function createScoreSynth(context: BaseAudioContext, mix: ScoreMix) {
  const output = bandOutput(context);
  const channel = (level: number) => {
    const node = context.createGain();
    node.gain.value = level;
    node.connect(output.gain);
    return node;
  };
  output.gain.gain.value = mix.master / 100 * .72;
  const click = channel(mix.click / 100);
  const channels = new Map(Object.keys(mix.channels).map(Number).map(i => [i, channel(level(mix,i))]));
  const sources = new Set<AudioScheduledSourceNode>();
  let noise: AudioBuffer | undefined;

  function update(next: ScoreMix) {
    const ramp = (node: GainNode, value: number) => node.gain.setTargetAtTime(value, context.currentTime, .006);
    ramp(output.gain, next.master / 100 * .72);
    ramp(click, next.click / 100);
    channels.forEach((node,i) => ramp(node, level(next,i)));
  }

  function play({hit, at, duration, offset, continuation}: Cue) {
    const dest = hit.sound === "click" ? click : channels.get(hit.track)!;
    const hz = noteAt(hit.midi).hz;
    function voice(source: OscillatorNode | AudioBufferSourceNode, seconds: number, volume: number,
      decay: boolean, startOffset = 0, filter?: BiquadFilterNode) {
      const envelope = context.createGain();
      const peak = volume * (hit.accent ? 1.2 : 1);
      const end = at + seconds;
      const attack = Math.min(seconds / 4, continuation ? .012 : .003);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(peak, at + attack);
      if (decay) envelope.gain.exponentialRampToValueAtTime(.0001, end);
      else {
        envelope.gain.setValueAtTime(peak, end - Math.min(.022, seconds / 4));
        envelope.gain.linearRampToValueAtTime(0, end);
      }
      if (filter) source.connect(filter).connect(envelope);
      else source.connect(envelope);
      envelope.connect(dest);
      sources.add(source);
      source.onended = () => {
        sources.delete(source);
        source.disconnect();
        filter?.disconnect();
        envelope.disconnect();
      };
      if ("buffer" in source) source.start(at, startOffset);
      else source.start(at);
      source.stop(end);
    }
    function tone(pitch: number, seconds: number, gain: number, decay = true, type: OscillatorType = "sine", sweep?: number) {
      const osc = context.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(pitch, at);
      if (sweep) osc.frequency.exponentialRampToValueAtTime(sweep, at + Math.min(.065,seconds));
      voice(osc, seconds, gain, decay);
    }
    switch (hit.sound) {
      case "click":
        tone(hit.accent ? 1350 : 820, Math.min(.055,duration), .29);
        break;
      case "bass": {
        const sample = bassSample(hit.midi, hit.pick);
        const buffer = cachedSample(sample.url);
        const start = sample.offset + offset * sample.rate;
        if (buffer && start + duration * sample.rate <= buffer.duration) {
          const source = context.createBufferSource();
          source.buffer = buffer;
          source.playbackRate.value = sample.rate;
          voice(source, duration, 1.6, false, start);
        } else {
          tone(hz, duration, .29, false);
          tone(2 * hz, duration, .13, false);
          if (!continuation) tone(3 * hz, duration, .09);
        }
        break;
      }
      case "drums": {
        if (hit.midi === 35 || hit.midi === 36) {
          tone(146, Math.min(duration, .23), .6, true, "sine", 48);
          break;
        }
        const snare = [37,38,39,40].includes(hit.midi);
        if (!noise) {
          noise = context.createBuffer(1, Math.ceil(.2 * context.sampleRate), context.sampleRate);
          const samples = noise.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
        }
        const buffer = context.createBufferSource();
        buffer.buffer = noise;
        const filter = context.createBiquadFilter();
        filter.type = snare ? "bandpass" : "highpass";
        filter.frequency.value = snare ? 1850 : 7100;
        voice(buffer, Math.min(duration, snare ? .18 : .105), snare ? .48 : .21, true, 0, filter);
        if (snare) tone(184, Math.min(duration,.11), .22);
        break;
      }
      case "guitar":
        tone(hz, duration, .145, false, "triangle");
        if (!continuation) tone(hz * 2, Math.min(duration,.3), .065);
        break;
      case "keys":
        tone(hz, duration, .135, false);
        if (!continuation) tone(hz * 2, duration, .05);
    }
  }

  function silence() {
    for (const source of sources) { source.disconnect(); source.stop(); }
    sources.clear();
  }
  return { play, update, silence, dispose() {
    silence();
    channels.forEach(node => node.disconnect());
    click.disconnect();
    output.stop();
  } };
}
