import type { createPlayer, Guide } from "./audio";
import { bandsFor, type Style } from "./band";
import type { Lesson } from "./course";
import { attacks, calibrateTiming, evaluate, liveReview, nextDrill, plan, type Attempt, type Correction, type Drill } from "./evaluation";
import type { BassInput } from "./input";
import { clickSteps, manualReason, sequence, type ScheduledStep, type Segment } from "./sequence";
import { analyze } from "./tuner";
import type { Observation } from "./tracker";

type Status = "idle" | "timing" | "guided" | "scored";
type State = {
  status: Status; delay: number | null; message: string; last?: Attempt; lesson?: string;
  live?: Correction[]; drill?: Drill; practiced?: Attempt;
};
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
      const disconnected = source && !next;
      source = next?.source;
      if (state.status === "timing" || state.status === "scored" || (disconnected && state.status === "guided")) {
        player.interruptGuide();
        update({message:"Cambió la entrada. Se descartó la vuelta incompleta."});
      }
      if (state.delay !== null) update({ delay:null, message:"Volvé a calibrar el ritmo con esta entrada." });
    });
  }

  function start(lesson: Lesson, range: Segment, tempo: number, mode: Exclude<Status,"idle">, adapt = false, style?: Style) {
    if (mode === "scored" && manualReason(lesson,range,tempo)) return run(lesson,range,tempo,"guided",false,style);
    run(lesson, range, tempo, mode, adapt, style);
  }

  function run(lesson: Lesson, range: Segment, tempo: number, mode: Exclude<Status,"idle">,
    adapt: boolean, style?: Style, drill?: Drill) {
    player.stop();
    player.stopPreview();
    const calibration = mode === "timing";
    const band = !calibration && style ? bandsFor(lesson).find(b=>b.style===style) : undefined;
    let scored = mode !== "guided";
    const source = scored ? input.analysis() : undefined;
    if (scored && source?.status !== "ready") {
      update({message:"Calibrá la entrada o elegí solo guía."});
      return;
    }
    const bpm = calibration ? 60 : drill?.bpm ?? tempo;
    const steps = calibration ? [...clickSteps, ...clickSteps] :
      sequence(lesson, drill ? {first:drill.bar,last:drill.bar,repeat:false,countIn:true} : range);
    const delay = calibration ? null : state.delay;
    const frames: Observation[] = [];
    let events: ScheduledStep[] = [];
    let release: (() => void) | undefined;
    let failure = "";
    update({status:mode, message:"", lesson:lesson.id, delay, live:undefined, drill, practiced:undefined,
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
        if (!audio && band) {
          scored = false;
          update({ status:"guided", message:"Seguís con acordes y pulso visual, sin evaluación." });
          return;
        }
        if (!audio) return fail("Sin reloj de audio. Probá con solo guía.");
        const pending = liveReview(events, frames, bpm, delay);
        release = analyze(source.source, source.threshold, false, frame => {
          if (frame.status === "unavailable") return fail("No se pudo analizar la entrada. Usá solo guía.");
          if (frame.at < downbeat - Math.max(.5,events[0].duration/2) + (delay ?? 0)/1000) return;
          frames.push(frame);
          if (!calibration) {
            const live = pending(frame.at);
            if (live) update({live});
          }
        });
      },
      end(complete) {
        release?.();
        if (!complete) {
          update({status:"idle", drill:undefined, live:undefined,
            message:failure || "Vuelta interrumpida. Al tocar de nuevo habrá cuatro pulsos de entrada."});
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
            update({status:"idle",drill:undefined,live:undefined,
              message:"Sin notas claras. Revisá la entrada, apagá las otras cuerdas y probá más lento."});
            return;
          }
          const next = adapt ? nextDrill(last, drill) : undefined;
          update({status:"idle",last:drill ? state.last : last, practiced:drill ? last : undefined,
            drill:undefined,live:last.corrections,message:drill && !next ? "Repaso terminado. Podés retomar el tramo original." : ""});
          if (next) return run(lesson,range,tempo,mode,true,style,next);
          if (adapt) return;
        } else update({status:"idle",message:"Vuelta completa en modo guía, sin calificación."});
        if (range.repeat) start(lesson,range,tempo,scored ? mode : "guided",false,style);
      },
    };
    // Guided band loops need a single lead-in. Scored attempts still close
    // individually to evaluate the capture before starting another take.
    void player.play({ steps, bpm, repeat:!!band && mode==="guided" && range.repeat, countIn:true, guide, band,
      lesson:calibration ? undefined : lesson });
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
      update({...initial,lesson:undefined,last:undefined,live:undefined,practiced:undefined,drill:undefined,delay:state.delay});
    },
  };
}
