import { z } from "zod";
import { getAuthenticatedUser } from "../../lib/auth";
import { isValidDateOnly } from "../../lib/tasks";
import { lessons } from "../../modules/english/course";
import { correctionModes, defaultCorrection } from "../../modules/english/correction";
import { historyLimit, validAttempt, type Attempt, type Level } from "../../modules/english/coach";
import { goal } from "../../modules/english/day";
import { dueCards, validSchedule, type Schedule } from "../../modules/english/review";
import { report, saveDay } from "../../modules/english/store";
import { assess, connectLive, historySchema, transcribe, tutor } from "../../modules/english/tutor";
import { sceneFor } from "../../modules/english/scenes";

function respond(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function authorized(request: Request, action: (owner: string) => Promise<Response>) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return respond({ error: "Iniciá sesión para practicar." }, 401);
    const expected = request.headers.get("X-Workspace-Owner");
    if (!user.policy.areas.includes("workspace") || (expected !== user.id && (expected || request.method !== "GET"))) {
      return respond({ error: "La cuenta o los permisos cambiaron. Recargá la página." }, 403);
    }
    return await action(user.id);
  } catch {
    return respond({ error: "No se pudo sincronizar Inglés. Volvé a intentarlo." }, 502);
  }
}

export function GET(request: Request) {
  return authorized(request, async owner => {
    const query = new URL(request.url).searchParams;
    const date = query.get("date");
    if (!isValidDateOnly(date)) return respond({ error: "Fecha inválida." }, 400);
    const result = await report(owner, date);
    return respond(query.has("summary") ? {
      started: result.started, seconds: result.day.active_seconds, due: dueCards(result.day.progress, date).length,
    } : result);
  });
}

const checkpoint = z.strictObject({
  previous: z.union([z.literal(""), z.uuid()]),
  practice_date: z.string().refine(isValidDateOnly),
  active_seconds: z.number().int().min(0).max(goal),
  voice_turns: z.number().int().min(0).max(10000),
  revision: z.uuid(),
  progress: z.strictObject({
    selected: z.string().refine(id => lessons.some(lesson => lesson.id === id)),
    reviews: z.custom<Schedule>(validSchedule).default({}),
    attempts: z.array(z.custom<Attempt>(validAttempt)).max(historyLimit)
      .refine(items => new Set(items.map(item => item.id)).size === items.length).default([]),
    results: z.record(z.string(), z.array(z.boolean().nullable())).refine(results =>
      Object.keys(results).length === lessons.length && lessons.every(lesson => results[lesson.id]?.length === lesson.turns.length)),
  }),
});

export function PUT(request: Request) {
  return authorized(request, async owner => {
    const parsed = checkpoint.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return respond({ error: "Revisá los datos de la práctica." }, 400);
    const { previous, ...day } = parsed.data;
    return await saveDay(owner, day, previous) ? respond({ saved: true })
      : respond({ error: "El progreso cambió en otro dispositivo." }, 409);
  });
}

const liveOffer = z.strictObject({
  lesson: z.string(), level: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  correction: z.enum(correctionModes).default(defaultCorrection),
  scene: z.number().int().nonnegative().optional(),
  sdp: z.string().max(65536).startsWith("v=0").refine(value =>
    /^m=audio /m.test(value) && /^m=application /m.test(value) && !/^m=video /m.test(value)),
});

function validRecording(audio: unknown): audio is File {
  return audio instanceof File && audio.size > 0 && audio.size <= 5_242_880 &&
    /^audio\/(webm|ogg|mp4|wav|mpeg)(;|$)/.test(audio.type);
}

export function POST(request: Request) {
  return authorized(request, async owner => {
    if (request.headers.get("content-type")?.split(";")[0] === "application/json") {
      if (Number(request.headers.get("content-length")) > 70000) return respond({ error: "Solicitud demasiado grande." }, 413);
      const parsed = liveOffer.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return respond({ error: "Conexión de voz inválida." }, 400);
      const { lesson, level, scene, sdp, correction } = parsed.data;
      const item = lessons.find(entry => entry.id === lesson);
      if (!item || (scene !== undefined && !item.turns[scene])) return respond({ error: "Escena inválida." }, 400);
      try {
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(18000)]);
        const context = scene === undefined ? undefined : sceneFor(item, scene);
        return respond({ sdp: await connectLive(item, level, context, correction, sdp, signal) });
      } catch {
        return respond({ error: "No se pudo iniciar la charla en vivo. Podés seguir por turnos." }, 502);
      }
    }
    if (Number(request.headers.get("content-length")) > 10_600_000) return respond({ error: "Grabación demasiado larga." }, 413);
    const form = await request.formData().catch(() => null);
    const lesson = lessons.find(item => item.id === form?.get("lesson"));
    let context;
    try { context = historySchema.safeParse(JSON.parse(String(form?.get("history")))); } catch { context = null; }
    const audio = form?.get("audio");
    const text = form?.get("text");
    const level = form?.get("level") ?? "0";
    const drill = form?.get("turn");
    const previous = form?.get("previous") ?? undefined;
    const variant = form?.get("scene");
    const evaluate = form?.get("evaluate") === "true";
    const invalid = () => respond({ error: "Escribí una frase corta o grabá hasta 30 segundos." }, 400);
    if (!lesson || !context?.success || (audio !== null && text !== null) ||
        typeof level !== "string" || !/^[012]$/.test(level)) return invalid();
    if ((evaluate || drill !== null) && !(audio instanceof File)) return invalid();
    if (previous !== undefined && (drill === null || !validRecording(previous))) return invalid();
    if (variant !== null && (drill !== null || typeof variant !== "string" || !/^\d$/.test(variant) || !lesson.turns[Number(variant)])) return invalid();
    const scene = variant === null ? undefined : sceneFor(lesson, Number(variant));
    if (!process.env.OPENAI_API_KEY?.trim()) return respond({ error: "Falta configurar la IA en el servidor." }, 503);
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(45000)]);
    let student = typeof text === "string" ? text.trim() : "";
    let assessment;
    if (audio instanceof File) {
      if (!validRecording(audio)) return invalid();
      if (drill !== null) {
        if (typeof drill !== "string" || !/^\d+$/.test(drill) || !lesson.turns[Number(drill)]) return invalid();
        try {
          return respond({ assessment: await assess(owner, audio, signal, lesson.turns[Number(drill)].answer, previous) });
        } catch {
          return respond({ error: "No se pudo evaluar la pronunciación. Probá otra vez. Tu nivel no cambió." }, 502);
        }
      }
      if (evaluate) {
        const timeout = AbortSignal.any([signal, AbortSignal.timeout(20000)]);
        assessment = assess(owner, audio, timeout).catch(() => ({
          outcome: "uncertain", phrase: "", feedback: "No se pudo evaluar esta grabación. Tu nivel no cambió.",
        }));
      }
      try {
        student = await transcribe(audio, signal, context.data.at(-1)?.english ?? scene?.prompt ?? lesson.turns[0].prompt) ?? "";
      } catch {
        return respond({ error: "No se pudo transcribir el audio. Probá de nuevo o escribí la frase." }, 502);
      }
      if (!student) return respond({ error: "No se entendió la frase. Probá con una grabación breve." }, 422);
    }
    if (!student || student.length > 600) return invalid();
    try {
      const result = await tutor(owner, lesson, context.data, student, signal, Number(level) as Level, scene);
      return respond({ ...result, assessment: await assessment });
    } catch {
      return respond({ student, error: "La IA no pudo responder. Podés reenviar el texto." }, 502);
    }
  });
}
