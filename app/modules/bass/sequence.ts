import type { Lesson, Position } from "./course";

export type Step = {
  bar: number;
  column: number;
  beat: number;
  beats: number;
  note: Position | null;
};
export type ScheduledStep = Step & { time: number; duration: number; index: number };
export type Segment = { first: number; last: number; repeat: boolean; countIn: boolean };

export function sequence(lesson: Lesson, range: Segment): Step[] {
  return lesson.bars.flatMap((bar, index) => {
    if (index < range.first || index > range.last) return [];
    const beats = 4 / bar.length;
    return bar.map((note, column) => ({ bar: index, column, beat: column * beats, beats, note }));
  });
}

const count = Array.from({ length: 4 }, (_, beat) => ({ bar: -1, column: beat, beat, beats: 1, note: null }));

// Negative indices are a one-time lead-in. Every subsequent start is relative
// to the preceding scheduled end, never to the arrival of a browser timer.
export function transport(steps: Step[], start: number, index: number, bpm: number, repeat: boolean,
  schedule: (event: ScheduledStep) => () => void, display: (event: ScheduledStep) => void) {
  let next = start;
  let current: ScheduledStep | undefined;
  let queued: { event: ScheduledStep; cancel: () => void } | undefined;

  function tick(now: number) {
    if (queued && queued.event.time <= now) {
      current = queued.event;
      queued = undefined;
      display(current);
    }
    if (queued) return true;
    if (index === steps.length && !repeat) return now < next;
    if (next > now + 0.055) return true;
    if (index === steps.length) index = 0;
    // After a long main-thread stall skip expired columns rather than bursting.
    while (true) {
      const step = index < 0 ? count[4 + index] : steps[index];
      const duration = 60 * step.beats / bpm;
      const event = { ...step, time: next, duration, index };
      next += duration;
      index++;
      if (next > now) {
        const cancel = schedule(event);
        if (event.time > now) queued = { event, cancel };
        else { current = event; display(event); }
        return true;
      }
      if (index === steps.length) {
        if (!repeat) return false;
        index = 0;
      }
    }
  }

  function cancelPending(now: number, loopOnly = false) {
    if (!queued || queued.event.time <= now) return;
    const startsLoop = queued.event.index === 0 && current?.index === steps.length - 1;
    if (loopOnly && !startsLoop) return;
    queued.cancel();
    next = queued.event.time;
    index = startsLoop ? steps.length : queued.event.index;
    queued = undefined;
  }

  return {
    tick,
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
