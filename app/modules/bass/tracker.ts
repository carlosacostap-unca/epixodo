import { cents, estimate } from "./detector";

export type Detection =
  | { status: "silent" | "unstable" | "waiting"; time: number; onset?: number }
  | { status: "note"; time: number; onset: number; hz: number; confidence: number; midi: number; centered: boolean };

// Block time is independent of the center of the pitch window.
export type Observation = Detection & { at: number };

// One tracker per active source. Times are measured on the original audio
// clock, including the first block of an attack before pitch is available.
export function createTracker(rate: number, threshold: number, waitForQuiet = false) {
  const hop = Math.round(rate / 50);
  const window = new Float32Array(hop * 5);
  const floor = Math.max(.001, threshold);
  let filled = 0, quiet = 0, previous = 0, prior = 0;
  let onset = 0, lastEnd = -1;
  let history: number[] = [];
  let inTuneSince = Infinity;

  function reset() {
    filled = 0;
    history = [];
    inTuneSince = Infinity;
  }

  return function track(samples: Float32Array, start: number): Detection {
    const end = start + hop / rate;
    const time = end - window.length / (2 * rate);
    if (Math.abs(start - lastEnd) > .001) reset();
    lastEnd = end;
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    const rms = Math.sqrt(energy / samples.length);
    if (rms < floor) {
      reset();
      prior = previous = 0;
      if (++quiet >= 3) waitForQuiet = false;
      return { status: waitForQuiet ? "waiting" : "silent", time: (start + end) / 2 };
    }
    quiet = 0;
    if (waitForQuiet) return { status: "waiting", time: (start + end) / 2 };
    // A new pluck after unpitched noise may never cross the silence gate.
    if (!filled || (filled >= 5 && (rms > previous * 2 || (rms > prior * 2 && rms > previous * 1.2)))) {
      reset();
      onset = start;
    }
    prior = previous;
    previous = rms;
    window.copyWithin(0, hop);
    window.set(samples, window.length - hop);
    if (++filled < 5) return { status: "unstable", time: (start + end) / 2, onset };
    const result = estimate(window, rate);
    if (!result) {
      history = [];
      inTuneSince = Infinity;
      return { status: "unstable", time, onset };
    }
    const midi = Math.round(69 + 12 * Math.log2(result.hz / 440));
    if (history.some(hz => Math.abs(cents(result.hz, hz)) > 25)) {
      history = [];
      inTuneSince = Infinity;
    }
    history.push(result.hz);
    if (history.length > 3) history.shift();
    const error = cents(result.hz, 440 * 2 ** ((midi - 69) / 12));
    if (Math.abs(error) > 5) inTuneSince = Infinity;
    else inTuneSince = Math.min(inTuneSince, time);
    if (history.length < 3) return { status: "unstable", time, onset };
    const hz = [...history].sort((a,b) => a-b)[1];
    return { status: "note", time, onset, hz, midi: Math.round(69 + 12 * Math.log2(hz / 440)),
      confidence: result.confidence, centered: time - inTuneSince >= .3 - 1e-6 };
  };
}
