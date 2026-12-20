// Schedule against the audio clock. The visual pulse also runs without audio.
export function createPlayer(report: (pulse: number) => void, unavailable: () => void) {
  let context: AudioContext | undefined;
  let timer: number | undefined;
  let next = 0, count = 0, bpm = 60;
  const nodes = new Set<OscillatorNode>();
  const pending: { time: number; beat: number }[] = [];

  function enable() {
    try {
      context ??= new AudioContext();
      if (context.state !== "running") {
        const active = context;
        void active.resume().catch(() => { if (context === active) unavailable(); });
        // Some browsers leave resume pending when playback is blocked.
        window.setTimeout(() => {
          if (context === active && active.state !== "running") unavailable();
        }, 500);
      }
    } catch { unavailable(); }
  }

  function tone(hz: number, time: number, duration: number, volume: number) {
    if (!context) return;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.frequency.value = hz;
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(volume, time + 0.005);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(envelope).connect(context.destination);
    nodes.add(oscillator);
    oscillator.onended = () => {
      nodes.delete(oscillator);
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(time);
    oscillator.stop(time + duration);
  }

  function silence() {
    for (const node of nodes) { node.stop(); node.disconnect(); }
    nodes.clear();
  }

  let audible = false;
  function tick() {
    const running = context?.state === "running";
    const now = running && context ? context.currentTime : performance.now() / 1000;
    if (running !== audible) {
      audible = running;
      next = now;
      pending.length = 0;
    }
    if (now - next > 0.15) next = now;
    if (next <= now + 0.08) {
      const beat = count++;
      if (running) tone(beat % 4 ? 820 : 1350, next, 0.055, beat % 4 ? 0.16 : 0.25);
      pending.push({ time: next, beat });
      next += 60 / bpm;
    }
    if (pending.length && pending[0].time <= now) report(pending.shift()!.beat);
  }

  function stop() {
    window.clearInterval(timer);
    timer = undefined;
    silence();
    pending.length = 0;
    if (context) void context.close().catch(() => {});
    context = undefined;
  }

  return {
    stop,
    start(tempo: number) {
      if (timer !== undefined) return;
      enable();
      bpm = tempo;
      count = 0;
      audible = context?.state === "running";
      next = audible && context ? context.currentTime : performance.now() / 1000;
      tick();
      timer = window.setInterval(tick, 20);
    },
    tempo(value: number) {
      if (timer !== undefined) next += 60 / value - 60 / bpm;
      bpm = value;
    },
    note(hz: number) {
      enable();
      if (!context) return;
      const time = context.currentTime;
      tone(hz, time, 1.6, 0.32);
      tone(hz * 2, time, 1.1, 0.18);
      tone(hz * 3, time, 0.65, 0.09);
    },
  };
}
