export const reviewQuestions = [
  { field: "strength", question: "¿Qué hice bien hoy?" },
  { field: "mistake", question: "¿En qué me equivoqué hoy o qué dejé de hacer?" },
  { field: "next_step", question: "¿Qué puedo hacer mañana para actuar mejor?" },
] as const;

export type ReviewAnswers = Record<(typeof reviewQuestions)[number]["field"], string>;
export const emptyAnswers: ReviewAnswers = { strength: "", mistake: "", next_step: "" };
export const answerLimit = 10000;

export function parseReviewAnswers(input: unknown): ReviewAnswers | null {
  if (!input || typeof input !== "object") return null;
  const values = input as Record<string, unknown>;
  const answers = { ...emptyAnswers };
  for (const { field } of reviewQuestions) {
    const value = values[field];
    if (typeof value !== "string" || value.length > answerLimit) return null;
    answers[field] = value.trim();
  }
  return Object.values(answers).some(Boolean) ? answers : null;
}
