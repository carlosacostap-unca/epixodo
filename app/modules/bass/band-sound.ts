import { bandEvents, type Band } from "./band";
import type { ScheduledStep } from "./sequence";

type Voice = (source: AudioBufferSourceNode | OscillatorNode, dest: AudioNode, time: number,
  seconds: number, volume: number, offset?: number, decay?: boolean) => () => void;

export function bandOutput(context: BaseAudioContext) {
  // Only the band and the example share this bus. Leave room for the click
  // and the independent monitored input. The soft knee only affects peaks.
  const gain = context.createGain();
  gain.gain.value = .58;
  const ceiling = context.createWaveShaper();
  ceiling.curve = Float32Array.from({length:2049},(_,i)=>{
    const x = i/1024-1;
    if (Math.abs(x) <= .6) return x;
    return Math.sign(x)*(.6+.15*Math.tanh((Math.abs(x)-.6)/.15));
  });
  gain.connect(ceiling).connect(context.destination);
  return { gain, stop() { gain.disconnect(); ceiling.disconnect(); } };
}

export function createBandSound(context: BaseAudioContext, band: Band,
  output: Record<"guitar" | "keys" | "drums" | "bass", AudioNode>, voice: Voice) {
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate*.16), context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;

  return (event: ScheduledStep) => {
    const cancel: (()=>void)[] = [];
    for (const hit of bandEvents(band,event)) {
      const { time, part, duration } = hit;
      const velocity = hit.accent ? 1 : .72;
      if (part === "kick") {
        const kick = context.createOscillator();
        kick.frequency.setValueAtTime(146,time);
        kick.frequency.exponentialRampToValueAtTime(48,time+.065);
        cancel.push(voice(kick,output.drums,time,.19,.45*velocity));
      } else if (part === "snare" || part === "hat") {
        const source = context.createBufferSource();
        source.buffer = noise;
        const filter = context.createBiquadFilter();
        const hat = part === "hat";
        filter.type = hat ? "highpass" : "bandpass";
        filter.frequency.value = hat ? 7100 : 1850;
        filter.Q.value = .65;
        filter.connect(output.drums);
        cancel.push(voice(source,filter,time,hat ? .065 : .16,(hat ? .14 : .37)*velocity));
        if (!hat) {
          const body = context.createOscillator();
          body.frequency.value = 184;
          cancel.push(voice(body,output.drums,time,.11,.19*velocity));
        }
      } else {
        const strum = part === "guitar";
        const volume = part === "bass" ? .31 : strum ? .135 : .071;
        hit.notes.forEach((midi,index)=>{
          const tone = context.createOscillator();
          tone.type = part === "keys" ? "sine" : "triangle";
          tone.frequency.value = 440 * 2 ** ((midi-69)/12);
          // Stagger strings within the written note, never across its end.
          const delay = strum ? index*.006 : 0;
          cancel.push(voice(tone,output[part],time+delay,duration*.94-delay,volume*velocity,0,strum));
        });
      }
    }
    return cancel;
  };
}
