import type { model } from "@coderline/alphatab/core";
import { ImportError, limits, type Change, type Visit, type WrittenBar } from "./model";

export function label(value?: string | null) {
  return (value ?? "").replace(/[\p{Cc}\p{Cf}]/gu, " ").trim().slice(0, 160);
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

// Keep exact subdivisions, including tuplets which do not divide alphaTab's 960 PPQ.
export function rhythm(beat: model.Beat) {
  const { duration, dots, tupletNumerator: n, tupletDenominator: d } = beat;
  const numerator = (duration < 0 ? 4 * -duration : 4) * (2 ** (dots + 1) - 1) * (d > 0 && n > 0 ? d : 1);
  const denominator = Math.max(1, duration) * 2 ** dots * (d > 0 && n > 0 ? n : 1);
  if (!(numerator > 0 && denominator > 0 && Number.isSafeInteger(denominator) && Number.isSafeInteger(numerator))) {
    throw new ImportError("Hay una duración ilegible.");
  }
  return { numerator, denominator };
}

export function resolution(score: model.Score) {
  let units = 960, count = 0;
  for (const track of score.tracks) for (const staff of track.staves) {
    for (const bar of staff.bars) for (const voice of bar.voices) for (const beat of voice.beats) {
      count += Math.max(1, beat.notes.length) + Number(beat.hasChord);
      if (count > limits.events) throw new ImportError("La partitura supera los 250.000 eventos.");
      const { numerator, denominator } = rhythm(beat);
      const base = denominator / gcd(numerator, denominator);
      units *= base / gcd(units, base);
      if (units > 100000000) throw new ImportError("Las subdivisiones son demasiado complejas.");
    }
  }
  return units;
}

export function writtenBars(score: model.Score, units: number): WrittenBar[] {
  let section = "";
  return score.masterBars.map(m => {
    const { timeSignatureNumerator: numerator, timeSignatureDenominator: denominator } = m;
    const full = 4 * units * numerator / denominator;
    const length = m.isAnacrusis ? Math.round(m.calculateDuration() * units / 960) : full;
    if (!(numerator > 0 && denominator > 0 && length > 0 && Number.isSafeInteger(length))) {
      throw new ImportError("No se pudo leer la métrica de un compás.");
    }
    if (m.section) section = label(m.section.text || m.section.marker);
    const tempos = m.tempoAutomations.map(t => ({
      offset: Math.round(full * t.ratioPosition), bpm: t.value, linear: t.isLinear,
    })).sort((a, b) => a.offset - b.offset);
    return { numerator, denominator, section, length, pickup: m.isAnacrusis, repeatStart: m.isRepeatStart,
      repeats: m.repeatCount, endings: m.alternateEndings, directions: Array.from(m.directions ?? []), tempos };
  });
}

export function timeline(bars: WrittenBar[], units: number) {
  const visits: Visit[] = [], tempo: Change[] = [];
  const stack: { start: number; pass: number; endings: number; bpm: number }[] = [];
  const warnings = new Set<string>();
  const navigation = "Navegación sin resolver. El seguimiento está desactivado.";
  const timing = "Tempo ausente o curva sin resolver. El seguimiento está desactivado.";
  let tick = 0, steps = 0, nextEnding = 0, bpm = 0;
  function change(start: number, value: number) {
    if (!(value > 0 && Number.isFinite(value))) { warnings.add(timing); return; }
    if (bpm === value) return;
    const last = tempo.at(-1);
    const ms = last ? last.ms + (start - last.start) * 60000 / last.bpm / units : 0;
    if (last?.start === start) tempo.pop();
    tempo.push({ start, ms, bpm: value });
    bpm = value;
  }
  for (let i = 0; i < bars.length;) {
    if (++steps > limits.visits * 8) throw new ImportError("Hay un ciclo de repeticiones excesivo.");
    const bar = bars[i];
    if (bar.directions.length) warnings.add(navigation);
    if (bar.repeatStart && stack.at(-1)?.start !== i) {
      stack.push({ start: i, pass: 1, endings: 0, bpm });
    }
    if (bar.repeats > 1 && !stack.length) stack.push({ start: 0, pass: 1, endings: 0, bpm: 0 });
    const loop = stack.at(-1);
    if (loop && bar.endings) loop.endings = bar.endings;
    const mask = loop?.endings || bar.endings;
    const pass = loop?.pass ?? (bar.endings ? nextEnding || 1 : 1);
    if (mask && (!loop && !nextEnding || pass > 8)) warnings.add(navigation);
    if (!mask || (mask & (1 << (pass - 1)))) {
      if (visits.length >= limits.visits || !Number.isSafeInteger(tick + bar.length)) {
        throw new ImportError("El recorrido supera las 20.000 apariciones o la duración admitida.");
      }
      visits.push({ bar: i, start: tick, end: tick + bar.length, section: bar.section, pass });
      for (const t of bar.tempos) {
        if (t.linear || !Number.isSafeInteger(t.offset) || t.offset < 0 || t.offset > bar.length) warnings.add(timing);
        else change(tick + t.offset, t.bpm);
      }
      tick += bar.length;
    }
    if (!bar.endings) nextEnding = 0;
    if (loop && bar.repeats > 1) {
      if (loop.pass < bar.repeats) {
        loop.pass++;
        loop.endings = 0;
        if (loop.bpm) change(tick, loop.bpm);
        i = loop.start;
        continue;
      }
      nextEnding = loop.pass;
      stack.pop();
    }
    i++;
  }
  if (stack.length) warnings.add(navigation);
  if (tempo[0]?.start !== 0) warnings.add(timing);
  if (!visits.length) throw new ImportError("No hay compases que se puedan recorrer.");
  return { visits, tempo, warnings, follow: !warnings.size };
}
