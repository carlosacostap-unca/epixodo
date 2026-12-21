import type { Lesson, Note } from "./course";

export type Step = {
  bar: number;
  column: number;
  beat: number;
  beats: number;
  note: Note | null;
};
export type ScheduledStep = Step & { time: number; duration: number; index: number };
export type TransportEvent = ScheduledStep & { turn: number; offset: number };
export type Segment = { first: number; last: number; repeat: boolean; countIn: boolean };

export function sequence(lesson: Pick<Lesson,"bars">, range: Segment): Step[] {
  return lesson.bars.flatMap((bar, index) => {
    if (index < range.first || index > range.last) return [];
    const beats = 4 / bar.length;
    return bar.map((note, column) => ({ bar: index, column, beat: column * beats, beats, note }));
  });
}

// The tracker needs a stable pitch window plus time to distinguish a new onset.
// Keep existing eighth-note reports valid up to 200 BPM (150 ms).
export function manualReason(lesson: Lesson, range: Pick<Segment, "first" | "last">, bpm: number) {
  if (lesson.manual) return lesson.manual;
  if (lesson.bars.slice(range.first, range.last+1).some(bar => 240 / bar.length / bpm < .15))
    return "A esta velocidad el detector puede confundir ataques. Bajá el tempo para recibir correcciones.";
}

export function beatLabel(beat: number) {
  return Number.isInteger(beat) ? String(beat + 1) : ["", "e", "y", "a"][(beat % 1) * 4];
}

const count = Array.from({ length: 4 }, (_, beat) => ({ bar: -1, column: beat, beat, beats: 1, note: null }));

// Negative indices are a one-time lead-in. Every subsequent start is relative
// to the preceding scheduled end, never to the arrival of a browser timer.
export function transport(steps: Step[], start: number, index: number, bpm: number, repeat: boolean,
  schedule: (event: TransportEvent) => () => void, display: (event: TransportEvent) => void, turn = 1, lockBeat = false) {
  let next = start;
  let attackTempo = bpm;
  let current: TransportEvent | undefined;
  let queued: { event: TransportEvent; cancel: () => void } | undefined;
  let length = 0;
  const offsets = steps.map(step => {
    const offset = length;
    length += step.beats;
    return offset;
  });

  // Read-only projection: a late animation frame never schedules audio.
  function position(now: number) {
    const event = queued && (!current || queued.event.time <= now) ? queued.event : current;
    if (!event) return;
    const rate = event.beats / event.duration;
    const beat = event.offset + (now - event.time) * rate;
    return { now, event, beat: repeat ? beat : Math.min(length * event.turn, beat), bpm: 60 * rate,
      nextTime: event.time + event.duration };
  }

  function tick(now: number) {
    if (queued && queued.event.time <= now) {
      current = queued.event;
      queued = undefined;
      if (current.time + current.duration > now) display(current);
    }
    if (queued) return true;
    if (index === steps.length && !repeat) return now < next;
    if (next > now + 0.055) return true;
    // After a long main-thread stall skip expired columns rather than bursting.
    while (true) {
      if (index === steps.length) { index = 0; turn++; }
      const step = index < 0 ? count[4 + index] : steps[index];
      // A sustained voice has already been scheduled for its full length.
      // Apply tempo changes at the next attack or silence.
      // Band strums may span several columns within one beat.
      if (!step.note?.hold && (!lockBeat || Number.isInteger(step.beat))) attackTempo = bpm;
      const duration = 60 * step.beats / attackTempo;
      const offset = index < 0 ? index : (turn - 1) * length + offsets[index];
      const event = { ...step, time: next, duration, index, offset, turn };
      next += duration;
      index++;
      if (next > now) {
        const cancel = schedule(event);
        if (event.time > now) queued = { event, cancel };
        else { current = event; display(event); }
        return true;
      }
      if (index === steps.length && !repeat) return false;
    }
  }

  function cancelPending(now: number, loopOnly = false) {
    if (!queued || queued.event.time <= now) return;
    const startsLoop = queued.event.index === 0 && queued.event.turn > (current?.turn ?? 1);
    if (loopOnly && !startsLoop) return;
    queued.cancel();
    next = queued.event.time;
    index = startsLoop ? steps.length : queued.event.index;
    if (startsLoop) turn--;
    queued = undefined;
  }

  return {
    tick, position,
    cursor: () => current?.index ?? queued?.event.index ?? index,
    tempo(value: number, now: number) {
      cancelPending(now);
      bpm = value;
    },
    loop(value: boolean, now: number) {
      repeat = value;
      // A new pass may already be scheduled just before the last beat ends.
      if (!repeat) cancelPending(now, true);
    },
  };
}

export const clickSteps: Step[] = count.map(step => ({ ...step, bar: 0 }));
