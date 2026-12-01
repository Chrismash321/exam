import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, safeJson } from "@/lib/utils";

const schema = z.object({ examId: z.string().min(1) });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "STUDENT") return jsonError("Students only", 403);

  try {
    const { examId } = schema.parse(await req.json());
    const exam = await prisma.exam.findUnique({
      where: { id: examId },
      include: { questions: { orderBy: { order: "asc" } } },
    });
    if (!exam || !exam.published) return jsonError("Exam not available", 404);

    const now = new Date();
    if (exam.startsAt && now < exam.startsAt) return jsonError("Exam not open yet", 403);
    if (exam.endsAt && now > exam.endsAt) return jsonError("Exam window closed", 403);

    const existing = await prisma.attempt.findUnique({
      where: { examId_studentId: { examId, studentId: session.id } },
      include: { answers: true },
    });

    if (existing) {
      if (existing.status === "SUBMITTED") {
        return jsonError("Already submitted", 409);
      }
      if (now > existing.endsAt) {
        await prisma.attempt.update({
          where: { id: existing.id },
          data: { status: "EXPIRED" },
        });
        return jsonError("Attempt expired", 403);
      }
      return Response.json({
        attempt: sanitizeAttempt(existing, exam),
      });
    }

    const endsAt = new Date(now.getTime() + exam.durationMinutes * 60 * 1000);
    const cappedEndsAt =
      exam.endsAt && exam.endsAt < endsAt ? exam.endsAt : endsAt;

    const attempt = await prisma.attempt.create({
      data: {
        examId,
        studentId: session.id,
        endsAt: cappedEndsAt,
        answersJson: "{}",
        answers: {
          create: exam.questions.map((q) => ({
            questionId: q.id,
            codeResponse: q.type === "CODE" ? q.starterCode || "" : null,
          })),
        },
      },
      include: { answers: true },
    });

    return Response.json({ attempt: sanitizeAttempt(attempt, exam) });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Start failed", 400);
  }
}

function sanitizeAttempt(
  attempt: {
    id: string;
    examId: string;
    startedAt: Date;
    endsAt: Date;
    status: string;
    submittedAt: Date | null;
    scoreTotal: number | null;
    scoreMax: number | null;
    answersJson: string;
    answers: Array<{
      id: string;
      questionId: string;
      mcqOptionId: string | null;
      textResponse: string | null;
      codeResponse: string | null;
    }>;
  },
  exam: {
    id: string;
    title: string;
    moduleCode: string;
    durationMinutes: number;
    shuffleQuestions: boolean;
    releaseResults: boolean;
    questions: Array<{
      id: string;
      type: string;
      prompt: string;
      points: number;
      order: number;
      optionsJson: string | null;
      codeLanguage: string | null;
      starterCode: string | null;
      sampleTestsJson: string | null;
    }>;
  }
) {
  let questions = exam.questions.map((q) => ({
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    points: q.points,
    order: q.order,
    options: safeJson(q.optionsJson, [] as Array<{ id: string; text: string }>),
    codeLanguage: q.codeLanguage,
    starterCode: q.starterCode,
    sampleTests: safeJson(q.sampleTestsJson, [] as unknown[]),
  }));

  if (exam.shuffleQuestions) {
    questions = [...questions].sort(() => Math.random() - 0.5);
  }

  return {
    id: attempt.id,
    examId: attempt.examId,
    startedAt: attempt.startedAt,
    endsAt: attempt.endsAt,
    status: attempt.status,
    submittedAt: attempt.submittedAt,
    scoreTotal: exam.releaseResults ? attempt.scoreTotal : null,
    scoreMax: exam.releaseResults ? attempt.scoreMax : null,
    answers: attempt.answers,
    exam: {
      id: exam.id,
      title: exam.title,
      moduleCode: exam.moduleCode,
      durationMinutes: exam.durationMinutes,
      releaseResults: exam.releaseResults,
      questions,
    },
  };
}
