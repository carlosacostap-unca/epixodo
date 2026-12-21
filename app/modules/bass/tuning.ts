import { noteAt, pitch } from "./practice";
import { cents } from "./detector";
import type { Detection } from "./tracker";

export const strings = [4, 3, 2, 1].map(string => ({ string, ...pitch(string, 0) }));
export type Mode = "auto" | "manual" | "chromatic";
export function tuning(event: Extract<Detection, { status: "note" }>, mode: Mode, selected: number) {
  const measured = noteAt(event.midi);
  const nearest = strings.reduce((best, ref) =>
    Math.abs(cents(event.hz, ref.hz)) < Math.abs(cents(event.hz, best.hz)) ? ref : best);
  const target = mode === "manual" ? strings.find(ref => ref.string === selected)! : nearest;
  const chromatic = mode === "chromatic";
  const deviation = cents(event.hz, chromatic ? measured.hz : target.hz);
  if (mode === "auto" && Math.abs(deviation) > 100 + 1e-6) {
    return { measured, instruction: "Elegí la cuerda manualmente." };
  }
  if (chromatic && (event.midi < 28 || event.midi > 55)) {
    return { measured, instruction: "Fuera del rango de Mi1 a Sol3." };
  }
  const centered = Math.abs(deviation) <= 5 + 1e-6;
  const instruction = !centered ? (deviation < 0 ? "Subí" : "Bajá") :
    !event.centered ? "Sostené la nota" : "Afinada";
  return { measured, target: chromatic ? undefined : target, deviation, instruction };
}
