export const correctionModes = ["gentle", "balanced", "intensive"] as const;
export type CorrectionMode = typeof correctionModes[number];
export const defaultCorrection: CorrectionMode = "balanced";

export const corrections = {
  gentle: {
    label: "Suave",
    description: "Solo te corrige si cuesta entender lo que decís.",
    instruction: "Corregí solo si algo impide entender el mensaje. Modelá la expresión y pedí una aclaración. Dejá pasar detalles menores.",
  },
  balanced: {
    label: "Equilibrada",
    description: "Te da consejos breves de pronunciación, entonación o gramática sin frenar la charla.",
    instruction: "De vez en cuando, elegí un error claro o recurrente de pronunciación, entonación o gramática. " +
      "Dá un consejo breve y retomá la charla en el mismo turno. Evitá corregir en turnos consecutivos salvo que no entiendas.",
  },
  intensive: {
    label: "Intensiva",
    description: "Te corrige con más frecuencia y te invita a repetir frases cortas.",
    instruction: "En cada intervención con un error claro de pronunciación, entonación o gramática, elegí el más útil. " +
      "Pedí repetir un fragmento corto y esperá. Al reintentar, comentá brevemente cómo salió y retomá la charla sin insistir.",
  },
};

export function correctionInstruction(mode: CorrectionMode) {
  const { label, instruction } = corrections[mode];
  return "Modalidad de corrección vigente (" + label + "). Reemplaza cualquier modalidad anterior. " + instruction;
}
