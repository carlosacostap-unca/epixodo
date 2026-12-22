export const limits = {
  input: 10 * 1024 ** 2, expanded: 64 * 1024 ** 2, timeout: 15000,
  tracks: 64, bars: 5000, visits: 20000, events: 250000,
};
export class ImportError extends Error {}

export function extension(name: string, size: number) {
  if (size > limits.input) throw new ImportError("El archivo supera los 10 MiB.");
  if (!size) throw new ImportError("El archivo está vacío.");
  const ext = name.match(/\.(gp[345x]?)$/i)?.[1];
  if (!ext) throw new ImportError("Elegí un archivo GP3, GP4, GP5, GPX o GP.");
  return ext.toLowerCase();
}

export type Staff = {
  track: number; staff: number; name: string; program: number;
  percussion: boolean; tuning: number[]; capo: number; transpose: number;
  issue: string;
};

export type WrittenBar = {
  numerator: number; denominator: number; length: number; pickup: boolean;
  section: string; repeatStart: boolean; repeats: number; endings: number;
  directions: number[]; tempos: { offset: number; bpm: number; linear: boolean }[];
};
export type Visit = {
  bar: number; pass: number; start: number; end: number; section: string;
};
export type Change = { start: number; bpm: number; ms: number };

export type MusicalEvent = {
  part: number; visit: number; voice: number; beat: number; note: number;
  start: number; end: number; kind: "attack" | "hold" | "rest" | "unknown" | "chord";
  midi: number | null; string: number | null; fret: number | null;
  origin: number | null; chord: string; effects: string[];
};

// All positions are integer numerators over the same quarter-note denominator.
// Array indices identify parts, written bars, visits and events within a revision.
export type Piece = {
  version: 1; id: string; revision: number; format: number; title: string; artist: string;
  units: number; parts: Staff[]; bars: WrittenBar[]; visits: Visit[]; tempo: Change[];
  events: MusicalEvent[]; warnings: string[]; follow: boolean; selected: number | null;
};

export function suggestion(parts: Staff[]) {
  const candidates = parts.filter(p => !p.issue);
  return candidates.length === 1 ? parts.indexOf(candidates[0]) : null;
}

export function milliseconds(piece: Piece, tick: number) {
  if (!piece.follow || tick < 0 || tick > piece.visits.at(-1)!.end) return null;
  let lo = 0, hi = piece.tempo.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1;
    if (piece.tempo[mid].start <= tick) lo = mid;
    else hi = mid;
  }
  const change = piece.tempo[lo];
  return Math.round(change.ms + (tick - change.start) * 60000 / piece.units / change.bpm);
}
