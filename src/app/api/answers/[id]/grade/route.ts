import { z } from "zod";
import { getSession } from "@/lib/auth";
import { finalScoreForAnswer } from "@/lib/grading";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  manualScore: z.number().min(0),
  feedback: z.string().optional(),
});

export async function POST(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);
  const { id } = await params;

  const answer = await prisma.answer.findUnique({
    where: { id },
    include: {
      question: true,
      attempt: { include: { exam: true, answers: true } },
    },
  });
  if (!answer || answer.attempt.exam.createdById !== session.id) {
    return jsonError("Not found", 404);
  }
  if (answer.question.type !== "TEXT") {
    return jsonError("Only TEXT answers are manually graded", 400);
  }
  if (schema && answer.question.points < 0) {
    // no-op guard
  }

  try {
    const body = schema.parse(await req.json());
    if (body.manualScore > answer.question.points) {
      return jsonError(`Max score is ${answer.question.points}`);
    }

    const updated = await prisma.answer.update({
      where: { id },
      data: {
        manualScore: body.manualScore,
        feedback: body.feedback || null,
      },
    });

    const all = await prisma.answer.findMany({
      where: { attemptId: answer.attemptId },
    });
    const total = all.reduce((sum, a) => {
      if (a.id === updated.id) return sum + finalScoreForAnswer(updated);
      return sum + finalScoreForAnswer(a);
    }, 0);

    await prisma.attempt.update({
      where: { id: answer.attemptId },
      data: { scoreTotal: Number(total.toFixed(2)) },
    });

    return Response.json({ answer: updated });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Grade failed", 400);
  }
}
