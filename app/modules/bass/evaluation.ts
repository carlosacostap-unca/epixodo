import type { Lesson } from "./course";
import { cents } from "./detector";
import { noteAt, pitch } from "./practice";
import { manualReason, sequence, type ScheduledStep, type Step } from "./sequence";
import type { Observation } from "./tracker";

export function plan(steps: Step[], start: number, bpm: number): ScheduledStep[] {
  let time = start;
  const events: ScheduledStep[] = [];
  for (const step of steps) {
    if (step.note?.hold) continue;
    const beats = step.beats * (step.note?.span ?? 1);
    const duration = beats * 60 / bpm;
    events.push({ ...step, beats, time, duration, index:events.length });
    time += duration;
  }
  return events;
}

function median(values: number[]) {
  const sorted = [...values].sort((a,b) => a-b);
  return (sorted[Math.floor((sorted.length-1)/2)] + sorted[Math.floor(sorted.length/2)]) / 2;
}

// Matches are selected by distance, then score order and attack order.
// An extra pluck cannot fill a second position or earn two hits.
function associate(events: ScheduledStep[], times: number[]) {
  const pairs = events.flatMap(event => times.flatMap((time, attack) => {
    const distance = Math.abs(time - event.time);
    return distance <= event.duration / 2 + 1e-7 ? [{ event, attack, distance }] : [];
  }));
  pairs.sort((a,b) => a.distance - b.distance || a.event.index - b.event.index || a.attack - b.attack);
  const assigned = new Map<number, number>();
  const used = new Set<number>();
  for (const { event, attack } of pairs) {
    if (assigned.has(event.index) || used.has(attack)) continue;
    assigned.set(event.index, attack);
    used.add(attack);
  }
  return { assigned, used };
}

export function calibrateTiming(clicks: number[], attacks: number[]) {
  if (clicks.length !== 8) return null;
  const events = clicks.map((time,index) => ({time,index,duration:1,bar:0,column:index,beat:index,beats:1,note:null}));
  const { assigned } = associate(events, attacks);
  const delays = [...assigned].map(([index,attack]) => Math.round((attacks[attack] - clicks[index]) * 1000));
  if (delays.length < 6) return null;
  const center = median(delays);
  if (median(delays.map(delay => Math.abs(delay-center))) > 60) return null;
  const consistent = delays.filter(delay => Math.abs(delay-center) <= 120);
  return consistent.length >= 6 ? Math.round(median(consistent)) : null;
}

export type PracticeReport = {
  version: 1; first: number; last: number; bpm: number; calibrated: boolean;
  notes: number; rests: number; unknown: number; missed: number; extra: number;
  pitchHits: number; rhythmHits: number; quiet: number; correct: number; streak: number;
};

export function metrics(report: PracticeReport) {
  const r = report;
  const observed = r.notes + r.rests;
  const attacks = r.notes + r.extra;
  const coverage = observed / (observed + r.unknown);
  const values = {
    notes: attacks ? r.pitchHits / attacks : null,
    rhythm: r.calibrated && attacks ? r.rhythmHits / attacks : null,
    rests: r.rests ? r.quiet / r.rests : null,
    continuity: observed ? r.streak / observed : null,
  };
  const applicable = Object.values(values).filter(v => v !== null);
  const overall = r.calibrated && coverage >= .8 && applicable.length ?
    Math.round(100 * applicable.reduce((sum,v) => sum + v, 0) / applicable.length) : null;
  return { ...values, coverage, overall };
}

const counts = ["first","last","notes","rests","unknown","missed","extra","pitchHits","rhythmHits","quiet","correct","streak"] as const;
export function validReport(value: unknown, lesson: Lesson): value is PracticeReport {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const r = value as PracticeReport;
  if (Object.keys(r).length !== counts.length + 3 || r.version !== 1 || typeof r.calibrated !== "boolean" ||
      !Number.isFinite(r.bpm) || ![1,.75,.5].some(speed => Number.isInteger(r.bpm/speed) && r.bpm/speed >= 40 && r.bpm/speed <= 200) ||
      !counts.every(k => Object.hasOwn(r,k) && Number.isSafeInteger(r[k]) && r[k] >= 0)) return false;
  if (r.first > r.last || r.last >= lesson.bars.length) return false;
  if (manualReason(lesson,r,r.bpm)) return false;
  const steps = plan(sequence(lesson,{ ...r, repeat:false, countIn:false }),0,r.bpm);
  const notes = steps.filter(step => step.note).length;
  const played = r.notes - r.missed;
  if (r.notes > notes || r.rests > steps.length-notes || r.notes+r.rests+r.unknown !== steps.length ||
      r.pitchHits > played || r.rhythmHits > played || (!r.calibrated && r.rhythmHits !== 0) || r.quiet > r.rests ||
      r.extra > Math.ceil((r.last-r.first+1)*240/r.bpm*50)+100) return false;
  const goodNotes = r.correct - r.quiet;
  const timed = r.calibrated ? r.rhythmHits : played;
  if (goodNotes < Math.max(0, r.pitchHits + timed - played - r.extra) || goodNotes > Math.min(r.pitchHits, timed)) return false;
  return r.streak <= r.correct && r.streak * (steps.length-r.correct+1) >= r.correct;
}

export function attacks(frames: Observation[]) {
  const found = new Map<number, number>();
  for (const frame of frames) {
    if (frame.status === "note" && frame.confidence >= .85 && !found.has(frame.onset)) {
      found.set(frame.onset, frame.hz);
    }
  }
  return [...found].map(([time,hz]) => ({time,hz}));
}

export type Correction = {
  bar: number; column: number; expected: string; received?: string; offset?: number;
  pitchOk?: boolean; timely?: boolean; extra: number;
  result: "correct" | "missed" | "ringing" | "unknown" | "adjust";
};
export type Attempt = { report: PracticeReport; corrections: Correction[]; repeatBar?: number };

// Keep the whole plan for matching early attacks to the next note. Only
// publish closed columns, allowing the detector time to resolve the pitch.
export function liveReview(events: ScheduledStep[], frames: Observation[], bpm: number, delay: number | null) {
  let closed = 0;
  return (at: number) => {
    const through = at - (delay ?? 0) / 1000 - .12;
    const previous = closed;
    while (closed < events.length && events[closed].time + events[closed].duration <= through) closed++;
    if (closed === previous) return;
    return evaluate(events, frames, bpm, delay)?.corrections.slice(0,closed);
  };
}

export type Drill = { bar: number; bpm: number; target: number; round: number; perfect: number };
export const maxRounds = 5;

export function nextDrill(attempt: Attempt, current?: Drill): Drill | undefined {
  const { report, repeatBar } = attempt;
  if (!report.calibrated || metrics(report).coverage < .8 || report.bpm < 40) return;
  const slower = Math.max(40, report.bpm - 5);
  if (!current) {
    if (repeatBar === undefined) return;
    return { bar:repeatBar, bpm:slower, target:report.bpm, round:1, perfect:0 };
  }
  if (current.round >= maxRounds || (repeatBar === undefined && report.unknown)) return;
  const perfect = repeatBar === undefined ? current.perfect + 1 : 0;
  const bpm = repeatBar !== undefined ? slower : perfect === 2 ? Math.min(current.bpm+5,current.target) : current.bpm;
  if (perfect === 2 && bpm === current.target) return;
  return { ...current, bpm, round:current.round+1, perfect:perfect % 2 };
}

export function evaluate(events: ScheduledStep[], frames: Observation[], bpm: number, delayMs: number | null): Attempt | null {
  const first = events[0], last = events[events.length-1];
  const delay = (delayMs ?? 0) / 1000;
  const detected = attacks(frames);
  const resolved = new Set(detected.map(hit=>hit.time));
  const uncertain = frames.filter(f => f.status === "unstable" && f.onset !== undefined &&
    !resolved.has(f.onset) && f.at-f.onset >= .04).map(f=>f.onset! - delay);
  const hits = detected.map(hit => ({ ...hit, time:hit.time-delay }))
    .filter(hit => hit.time >= first.time - first.duration/2 - 1e-7 && hit.time < last.time + last.duration);
  if (!hits.length) return null;
  const { assigned, used } = associate(events.filter(e => e.note), hits.map(h=>h.time));
  const extras = hits.filter((_,i) => !used.has(i));
  const report: PracticeReport = {
    version:1, first:first.bar, last:last.bar, bpm, calibrated:delayMs !== null,
    notes:0, rests:0, unknown:0, missed:0, extra:0, pitchHits:0, rhythmHits:0, quiet:0, correct:0, streak:0,
  };
  let streak = 0;
  const corrections = events.map(event => {
    const { time, duration, note, column, bar } = event;
    const end = time + duration;
    const target = note && pitch(note.string, note.fret);
    const hitIndex = assigned.get(event.index);
    const hit = hitIndex === undefined ? null : hits[hitIndex];
    const within = (t:number) => t >= time - 1e-7 && t < end - 1e-7;
    const extra = extras.filter(h => within(h.time) || (event === first && h.time < time)).length;
    const correction: Correction = { bar, column, expected:target?.label ?? "Silencio", extra, result:"unknown" };
    const blocks = frames.filter(f => within(f.at - delay));
    // An early pluck already assigned to the next note isn't a second
    // mistake in this rest. Only measure sustain from before the rest.
    const audible = blocks.filter(f => f.status === "note" && f.at-delay >= time+.05 && f.onset-delay < time);
    const doubtful = uncertain.some(t => target ? Math.abs(t-time) <= duration/2 : within(t));
    const reliable = !doubtful && blocks.length >= duration * 50 * .75 &&
      blocks.filter(f => f.status === "silent" || f.status === "note").length >= blocks.length * .6;

    if (target && hit) {
      report.notes++;
      const error = (hit.time-time)*1000;
      correction.received = noteAt(Math.round(69 + 12 * Math.log2(hit.hz/440))).label;
      correction.pitchOk = Math.abs(cents(hit.hz, target.hz)) <= 50 + 1e-6;
      if (correction.pitchOk) report.pitchHits++;
      if (report.calibrated) {
        correction.offset = Math.round(error);
        correction.timely = Math.abs(error) <= Math.min(100, duration*250) + 1e-6;
        if (correction.timely) report.rhythmHits++;
      }
      correction.result = correction.pitchOk && correction.timely !== false && !extra ? "correct" : "adjust";
    } else if (target && reliable) {
      report.notes++;
      report.missed++;
      correction.result = "missed";
    } else if (!target && (reliable || extra || audible.length >= 2)) {
      report.rests++;
      if (extra || audible.length >= 2) correction.result = "ringing";
      else { report.quiet++; correction.result = "correct"; }
    } else report.unknown++;
    if (target) report.extra += extra;
    if (correction.result === "correct") {
      report.correct++;
      report.streak = Math.max(report.streak, ++streak);
    } else streak = 0;
    return correction;
  });
  const repeatBar = corrections.find(c => c.result !== "correct" && c.result !== "unknown")?.bar;
  return { report, corrections, repeatBar };
}
