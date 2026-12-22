import { z } from "zod";
import { getAuthenticatedUser } from "../../lib/auth";
import { isValidDateOnly } from "../../lib/tasks";
import { lessons } from "../../modules/english/course";
import { gradeExam } from "../../modules/english/exam-grader";
import { validAnswers, validExam, type ExamResult } from "../../modules/english/exam";
import { correctionModes, defaultCorrection } from "../../modules/english/correction";
import { historyLimit, validAttempt, type Attempt, type Level } from "../../modules/english/coach";
import { goal } from "../../modules/english/day";
import { dueCards, validSchedule, type Schedule } from "../../modules/english/review";
import { report, saveDay } from "../../modules/english/store";
import { assess, connectLive, historySchema, transcribe, tutor } from "../../modules/english/tutor";
import { sceneFor } from "../../modules/english/scenes";
import { draftSchema, history, memory, rateNote, ratingSchema, saveCall, selectionSchema } from "../../modules/english/calls";
import { personalCards } from "../../modules/english/memory";
import { preparePlan, savedPlan } from "../../modules/english/planner";
import { validGuide, validStudy, type GuidedResults } from "../../modules/english/progress";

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
    if (query.has("calls")) return respond(await history(owner));
    const result = await report(owner, date);
    if (!query.has("summary")) return respond(result);
    const calls = await history(owner, date);
    return respond({
      started: result.started || calls.length > 0, seconds: result.day.active_seconds,
      due: dueCards(result.day.progress, date).length + personalCards(calls, date).length,
    });
  });
}

export function PATCH(request: Request) {
  return authorized(request, async owner => {
    const rating = ratingSchema.safeParse(await request.json().catch(() => null));
    if (!rating.success) return respond({ error: "Repaso inválido." }, 400);
    const call = await rateNote(owner, rating.data);
    return call ? respond(call) : respond({ error: "No encontramos esa corrección." }, 404);
  });
}

const checkpoint = z.strictObject({
  previous: z.union([z.literal(""), z.uuid()]),
  practice_date: z.string().refine(isValidDateOnly),
  active_seconds: z.number().int().min(0).max(goal),
  voice_turns: z.number().int().min(0).max(10000),
  revision: z.uuid(),
  progress: z.strictObject({
    exam: z.custom<ExamResult>(validExam).optional(),
    studied: z.custom<string[]>(validStudy).optional(),
    guided: z.custom<GuidedResults>(validGuide).optional(),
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
  handsFreeAt: z.int().min(0).max(goal - 1).optional(),
  planDate: z.string().refine(isValidDateOnly).optional(),
  lesson: z.string(), level: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  correction: z.enum(correctionModes).default(defaultCorrection),
  selection: selectionSchema.optional(),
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
    if (new URL(request.url).searchParams.has("exam")) {
      if (!request.headers.get("content-type")?.startsWith("multipart/form-data") ||
          Number(request.headers.get("content-length")) > 5_300_000) return respond({ error: "Revisá el envío del examen." }, 400);
      const form = await request.formData().catch(() => null);
      const audio = form?.get("audio");
      const text = form?.get("message");
      const paper = form?.get("paper");
      let answers;
      try { answers = JSON.parse(String(form?.get("answers"))); } catch { answers = null; }
      if (!validRecording(audio) || typeof text !== "string" || !text.trim() || text.length > 600 ||
          (paper !== "0" && paper !== "1") || !validAnswers(answers)) return respond({ error: "Revisá las respuestas y la grabación." }, 400);
      try {
        const grade = await gradeExam(owner, Number(paper), answers, text.trim(), audio,
          AbortSignal.any([request.signal, AbortSignal.timeout(60000)]));
        return grade ? respond(grade) : respond({ error: "No se oyó suficiente voz. Volvé a grabar la parte oral." }, 422);
      } catch { return respond({ error: "No se pudo evaluar el examen. Podés reintentar sin perder tus respuestas." }, 502); }
    }
    if (request.headers.get("content-type")?.split(";")[0] === "application/json") {
      if (Number(request.headers.get("content-length")) > 70000) return respond({ error: "Solicitud demasiado grande." }, 413);
      if (new URL(request.url).searchParams.has("plan")) {
        const parsed = z.strictObject({ date: z.string().refine(isValidDateOnly) }).safeParse(await request.json().catch(() => null));
        if (!parsed.success || Math.abs(Date.parse(parsed.data.date + "T12:00:00Z") - Date.now()) > 27 * 3600000) {
          return respond({ error: "Revisá la fecha del dispositivo." }, 400);
        }
        return respond(await preparePlan(owner, parsed.data.date));
      }
      if (new URL(request.url).searchParams.has("calls")) {
        const draft = draftSchema.safeParse(await request.json().catch(() => null));
        if (!draft.success || JSON.stringify(draft.data).length > 60000) return respond({ error: "Resumen inválido." }, 400);
        return respond(await saveCall(owner, draft.data));
      }
      const parsed = liveOffer.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return respond({ error: "Conexión de voz inválida." }, 400);
      const { lesson, level, scene, sdp, correction, selection, planDate, handsFreeAt } = parsed.data;
      if (handsFreeAt !== undefined && !planDate) return respond({ error: "Falta el plan diario." }, 400);
      const item = lessons.find(entry => entry.id === lesson);
      if (!item || (scene !== undefined && !item.turns[scene])) return respond({ error: "Escena inválida." }, 400);
      try {
        const signal = AbortSignal.any([request.signal, AbortSignal.timeout(18000)]);
        const plan = planDate && await savedPlan(owner, planDate);
        if (planDate && (!plan || plan.lesson !== lesson || selection || scene !== undefined)) return respond({ error: "Plan inválido." }, 400);
        const notes = await memory(owner, lesson, selection);
        if (selection && (!notes.length || scene !== undefined)) return respond({ error: "Corrección inválida." }, 400);
        const context = plan ? plan.scene : selection ? notes[0].scene : scene === undefined ? undefined : sceneFor(item, scene);
        return respond({ sdp: await connectLive(item, level, context, correction, sdp, signal, notes, plan || undefined, handsFreeAt) });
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
    const selected = form?.get("selection");
    const planDate = form?.get("planDate");
    if (planDate != null && (!isValidDateOnly(planDate) || selected != null || variant != null)) return invalid();
    const plan = typeof planDate === "string" ? await savedPlan(owner, planDate) : undefined;
    if (planDate && plan?.lesson !== lesson.id) return invalid();
    let selection;
    if (selected != null) {
      if (variant != null || typeof selected !== "string") return invalid();
      try { selection = selectionSchema.parse(JSON.parse(selected)); } catch { return invalid(); }
    }
    const notes = selection || drill === null ? await memory(owner, lesson.id, selection) : [];
    if (selection && !notes.length) return invalid();
    const scene = plan ? plan.scene : selection ? notes[0].scene : variant === null ? undefined : sceneFor(lesson, Number(variant));
    if (!process.env.OPENAI_API_KEY?.trim()) return respond({ error: "Falta configurar la IA en el servidor." }, 503);
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(45000)]);
    let student = typeof text === "string" ? text.trim() : "";
    let assessment;
    if (audio instanceof File) {
      if (!validRecording(audio)) return invalid();
      if (drill !== null) {
        if (typeof drill !== "string" || !/^\d+$/.test(drill) || !lesson.turns[Number(drill)]) return invalid();
        try {
          if (plan && !plan.phrases[Number(drill)]) return invalid();
          const target = plan ? plan.phrases[Number(drill)].answer : selection ? notes[0].target : lesson.turns[Number(drill)].answer;
          return respond({ assessment: await assess(owner, audio, signal, target, previous) });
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
      const result = await tutor(owner, lesson, context.data, student, signal, Number(level) as Level, scene, notes, plan);
      return respond({ ...result, assessment: await assessment });
    } catch {
      return respond({ student, error: "La IA no pudo responder. Podés reenviar el texto." }, 502);
    }
  });
}
