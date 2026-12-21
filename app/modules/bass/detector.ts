// Pitch calculations run in the worker, never in the AudioWorklet's render loop.
export function cents(hz: number, target: number) {
  return 1200 * Math.log2(hz / target);
}

// A slap can contain weak subharmonics that make two cycles look more alike
// than one. Only correct the octave if two distinct upper partials (4f
// and 6f) dominate the odd ones. The shared partial at 2f is ambiguous.
function supportsLowerOctave(data: Float32Array, period: number) {
  function power(harmonic: number) {
    const coefficient = 2 * Math.cos(2 * Math.PI * harmonic / period);
    let a = 0, b = 0;
    for (let i = 0; i < data.length - 6; i++) {
      const next = data[i] + coefficient * a - b;
      b = a;
      a = next;
    }
    return a * a + b * b - coefficient * a * b;
  }
  const fundamental = power(1), third = power(3);
  const fourth = power(4), sixth = power(6);
  return fundamental + third >= (fourth + sixth) * .35 || Math.min(fourth,sixth) < .04 * (fourth + sixth);
}

// YIN on a 100 ms window. Average adjacent samples before decimation so the
// number of comparisons stays bounded even on high-rate USB interfaces.
export function estimate(samples: Float32Array, rate: number) {
  const stride = Math.max(1, Math.round(rate / 4800));
  const reduced = rate / stride;
  const data = new Float32Array(Math.floor(samples.length / stride));
  for (let i = 0; i < data.length; i++) {
    let sum = 0;
    for (let j = 0; j < stride; j++) sum += samples[i * stride + j];
    data[i] = sum / stride;
  }
  // Reduce pick noise and inharmonic upper partials before period matching.
  // Two moving averages preserve the first few harmonics of the course range.
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < data.length - 3; i++) {
      data[i] = (data[i] + data[i+1] + data[i+2] + data[i+3]) * .25;
    }
  }
  const min = Math.floor(reduced / 225);
  const max = Math.ceil(reduced / 32);
  const diff = new Float64Array(max + 2);
  const normalized = new Float64Array(max + 2);
  let total = 0;
  for (let lag = 1; lag <= max + 1; lag++) {
    let value = 0;
    for (let i = 0; i < data.length - 6 - max - 1; i++) {
      const delta = data[i] - data[i + lag];
      value += delta * delta;
    }
    diff[lag] = value;
    total += value;
    normalized[lag] = total ? value * lag / total : 1;
  }

  let period = 0;
  let residual = 1;
  for (let lag = min; lag <= max; lag++) {
    if (normalized[lag] >= 0.12 || normalized[lag] > normalized[lag-1] || normalized[lag] >= normalized[lag+1]) continue;
    const curve = diff[lag-1] + diff[lag+1] - 2 * diff[lag];
    if (curve <= 0) continue;
    // Compare interpolated minima to avoid favoring integer multiples just
    // because the actual period lies between two samples.
    const correction = (diff[lag-1] - diff[lag+1]) ** 2 / (8 * curve);
    const error = diff[lag] ? normalized[lag] * Math.max(0, 1 - correction / diff[lag]) : 0;
    // A dominant harmonic may give a convincing first minimum. Require a
    // substantial improvement at its multiple before preferring a lower note.
    if (!period || (Math.abs(lag - period * Math.round(lag / period)) <= 2 && error + .009 < residual * .5)) {
      period = lag;
      residual = error;
    }
  }
  if (!period || residual > .08) return;
  const left = diff[period-1], right = diff[period+1];
  const curvature = left + right - 2 * diff[period];
  if (curvature <= 0) return;
  const offset = (left - right) / (2 * curvature);
  let hz = reduced / (period + offset);
  if (hz < 110 && normalized[Math.round(period / 2)] < .5 && !supportsLowerOctave(data, period + offset)) hz *= 2;
  if (hz < 32 || hz > 225) return;
  return { hz, confidence: 1 - normalized[period] };
}
