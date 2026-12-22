import { milliseconds, type Piece, type Staff } from "./model";

export type Instrument = "bass" | "guitar" | "drums" | "keys";
export const timbreNames = { bass: "Bajo", guitar: "Guitarra", drums: "Batería", keys: "Teclado de reemplazo" };
export function instrument(part: Staff): Instrument {
  if (part.percussion) return "drums";
  if (part.program >= 32 && part.program <= 39) return "bass";
  if (part.program >= 24 && part.program <= 31) return "guitar";
  return "keys";
}

export type Hit = {
  event: number; track: number; midi: number; sound: Instrument | "click";
  pick: "finger" | "pick" | "slap"; accent: boolean;
  start: number; end: number;
};
export type Cue = {
  hit: Hit; at: number; duration: number; offset: number; continuation: boolean;
};
export type Region = { first: number; last: number; repeat: boolean; countIn: boolean };

function upperBound(values: number[], ms: number) {
  let lo = 0, hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (values[mid] <= ms) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function click(start: number, accent: boolean): Hit {
  return { event: -1, track: -1, midi: 0, sound: "click", accent, pick: "finger", start, end: start + 60 };
}

// Compile once per score. All boundaries use original milliseconds, including
// both ends of a note spanning tempo changes and written repeats.
export function performancePlan(piece: Piece) {
  if (!piece.follow) throw new Error("No se pudo resolver el recorrido o el tempo de la partitura.");
  const starts = piece.visits.map(v => milliseconds(piece, v.start)!);
  const duration = milliseconds(piece, piece.visits.at(-1)!.end)!;
  if (!Number.isSafeInteger(duration) || starts.some((s,i) => s === null || s >= (starts[i+1] ?? duration))) {
    throw new Error("Hay compases sin una duración válida.");
  }
  const tracks = piece.parts.filter(part => part.staff === 0);
  const notes = new Map<number, Hit>();
  for (const [event, e] of piece.events.entries()) {
    if (e.kind === "hold" && e.origin !== null) {
      const origin = notes.get(e.origin);
      if (origin) origin.end = Math.max(origin.end, milliseconds(piece, e.end) ?? duration);
    }
    if (e.kind !== "attack" || e.midi === null || e.end <= e.start) continue;
    const part = piece.parts[e.part];
    const start = milliseconds(piece, e.start);
    const end = milliseconds(piece, e.end) ?? duration;
    if (start === null || start >= end) continue;
    notes.set(event, { event, start, end, midi: e.midi, track: part.track, sound: instrument(part),
      pick: e.effects.includes("slap") || [36,37].includes(part.program) ? "slap" : part.program === 34 ? "pick" : "finger",
      accent: e.effects.includes("acento") });
  }
  const hits = [...notes.values()].sort((a,b) => a.start - b.start);
  let longest = 0;
  const ends = hits.map(hit => longest = Math.max(longest, hit.end));
  const sections: { name: string; first: number; last: number }[] = [];
  piece.visits.forEach((v,i) => {
    if (!v.section) return;
    const last = sections.at(-1);
    if (last?.name === v.section && last.last === i - 1 && piece.visits[i-1].bar + 1 === v.bar) last.last++;
    else sections.push({ name: v.section, first: i, last: i });
  });
  const visitAt = (ms: number) => Math.max(0, upperBound(starts, ms) - 1);
  function region({first,last}: Region) {
    if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || last >= starts.length || last < first) {
      throw new Error("Elegí un tramo válido. El último compás debe incluir al primero o estar después.");
    }
    const start = starts[first], end = starts[last + 1] ?? duration;
    const visit = piece.visits[first], bar = piece.bars[visit.bar];
    const tempo = piece.tempo.findLast(t => t.start <= visit.start)!;
    const beat = 60000 / tempo.bpm * 4 / bar.denominator;
    if (!(beat >= 1 && Number.isFinite(beat)) || bar.numerator > 256) throw new Error("Métrica o tempo fuera de rango.");
    return { start, end, length: end - start, beat, count: bar.numerator };
  }

  // Reconstruct only sounding notes after a discontinuity. A continuation
  // retains its original event id and is never a new attack for evaluation.
  function windowOfMusic(from: number, to: number, restore: boolean, metronome: boolean, emit: (hit: Hit) => void) {
    for (let i = upperBound(ends, from); i < hits.length && hits[i].start < to; i++) {
      const hit = hits[i];
      if (hit.start >= from || (restore && hit.end > from && hit.sound !== "drums")) emit(hit);
    }
    if (!metronome) return;
    for (let i = visitAt(from); i < starts.length && starts[i] < to; i++) {
      const v = piece.visits[i], bar = piece.bars[v.bar];
      for (let b = 0; b < Math.min(256,bar.numerator); b++) {
        const tick = v.start + b * piece.units * 4 / bar.denominator;
        if (tick >= v.end) break;
        const time = milliseconds(piece, tick)!;
        if (time >= from && time < to) emit(click(time, b === 0));
      }
    }
  }
  return { piece, duration, starts, tracks, sections, hits, visitAt, region, windowOfMusic, click };
}

export type PerformancePlan = ReturnType<typeof performancePlan>;
