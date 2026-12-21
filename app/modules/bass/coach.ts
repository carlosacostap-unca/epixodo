import type { createPlayer, Guide } from "./audio";
import type { Lesson } from "./course";
import { attacks, calibrateTiming, evaluate, plan, type Attempt } from "./evaluation";
import type { BassInput } from "./input";
import { clickSteps, sequence, type ScheduledStep, type Segment } from "./sequence";
import { analyze } from "./tuner";
import type { Observation } from "./tracker";

type Status = "idle" | "timing" | "guided" | "scored";
type State = { status: Status; delay: number | null; message: string; last?: Attempt; lesson?: string };
const initial: State = { status: "idle", delay: null, message: "" };

export function createCoach(input: BassInput, player: ReturnType<typeof createPlayer>) {
  let state = initial;
  const listeners = new Set<() => void>();
  function update(next: Partial<State>) {
    state = { ...state, ...next };
    listeners.forEach(fn => fn());
  }

  function watch() {
    let source = input.analysis()?.source;
    return input.subscribe(() => {
      const next = input.analysis();
      if (source === next?.source && next?.status !== "noise") return;
      source = next?.source;
      if (state.status === "timing" || state.status === "scored") {
        player.interruptGuide();
        update({message:"Cambió la entrada. Se descartó la vuelta incompleta."});
      }
      if (state.delay !== null) update({ delay:null, message:"Volvé a calibrar el ritmo con esta entrada." });
    });
  }

  function start(lesson: Lesson, range: Segment, tempo: number, mode: Exclude<Status,"idle">) {
    player.stop();
    player.stopPreview();
    const calibration = mode === "timing";
    const scored = mode !== "guided";
    const source = scored ? input.analysis() : undefined;
    if (scored && source?.status !== "ready") {
      update({message:"Calibrá la entrada o elegí solo guía."});
      return;
    }
    const bpm = calibration ? 60 : tempo;
    const steps = calibration ? [...clickSteps, ...clickSteps] : sequence(lesson,range);
    const delay = calibration ? null : state.delay;
    const frames: Observation[] = [];
    let events: ScheduledStep[] = [];
    let release: (() => void) | undefined;
    let failure = "";
    update({status:mode, message:"", lesson:lesson.id, delay,
      last: state.lesson === lesson.id ? state.last : undefined});

    function fail(reason: string) {
      failure = reason;
      player.interruptGuide();
    }

    const guide: Guide = {
      calibration,
      tail: source ? .2 + Math.max(0, (delay ?? 0)/1000) : 0,
      begin(downbeat, audio) {
        events = plan(steps, downbeat, bpm);
        if (!source) return;
        if (!audio) return fail("Sin reloj de audio. Probá con solo guía.");
        release = analyze(source.source, source.threshold, false, frame => {
          if (frame.status === "unavailable") return fail("No se pudo analizar la entrada. Usá solo guía.");
          if (frame.at < downbeat - Math.max(.5,events[0].duration/2) + (delay ?? 0)/1000) return;
          frames.push(frame);
        });
      },
      end(complete) {
        release?.();
        if (!complete) {
          update({status:"idle", message:failure || "Vuelta interrumpida. Al tocar de nuevo habrá cuatro pulsos de entrada."});
          return;
        }
        if (calibration) {
          const offset = calibrateTiming(events.map(e=>e.time), attacks(frames).map(a=>a.time));
          update({status:"idle", delay:offset, message:offset === null ?
            "Faltaron pulsaciones parejas. Repetí la calibración. El ritmo y la nota general quedan sin puntuar." :
            "Ritmo calibrado. El ajuste incluye tu tiempo de reacción."});
          return;
        }
        if (scored) {
          const last = evaluate(events, frames, bpm, delay);
          if (!last) {
            update({status:"idle",message:"Sin notas claras. Revisá la entrada, apagá las otras cuerdas y probá más lento."});
            return;
          }
          update({status:"idle",last,message:""});
        } else update({status:"idle",message:"Vuelta completa en modo guía, sin calificación."});
        if (range.repeat) start(lesson,range,tempo,mode);
      },
    };
    void player.play({ steps, bpm, repeat:false, countIn:true, guide });
  }

  return {
    start, watch, snapshot: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    adjust(value: number) {
      if (state.delay !== null && state.status === "idle" && Number.isInteger(value) && Math.abs(value)<=500)
        update({delay:value,message:"Ajuste de ritmo corregido."});
    },
    clear() {
      player.interruptGuide();
      update({...initial,lesson:undefined,last:undefined,delay:state.delay});
    },
  };
}
