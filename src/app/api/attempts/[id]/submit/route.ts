import { getSession } from "@/lib/auth";
import { finalScoreForAnswer, gradeQuestion } from "@/lib/grading";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "STUDENT") return jsonError("Forbidden", 403);
  const { id } = await params;

  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      answers: true,
      exam: { include: { questions: true } },
    },
  });
  if (!attempt || attempt.studentId !== session.id) return jsonError("Not found", 404);
  if (attempt.status === "SUBMITTED") {
    return Response.json({ attempt, alreadySubmitted: true });
  }

  try {
    let total = 0;
    let max = 0;

    for (const question of attempt.exam.questions) {
      max += question.points;
      const answer = attempt.answers.find((a) => a.questionId === question.id);
      const graded = await gradeQuestion(question, answer || {});
      const score =
        graded.manualScore != null
          ? graded.manualScore
          : graded.autoScore != null
            ? graded.autoScore
            : 0;
      total += score;

      if (answer) {
        await prisma.answer.update({
          where: { id: answer.id },
          data: {
            autoScore: graded.autoScore,
            runResultJson: graded.runResultJson,
          },
        });
      } else {
        await prisma.answer.create({
          data: {
            attemptId: id,
            questionId: question.id,
            autoScore: graded.autoScore,
            runResultJson: graded.runResultJson,
          },
        });
      }
    }

    // recompute from DB for consistency
    const freshAnswers = await prisma.answer.findMany({ where: { attemptId: id } });
    total = freshAnswers.reduce((sum, a) => sum + finalScoreForAnswer(a), 0);

    const updated = await prisma.attempt.update({
      where: { id },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        scoreTotal: Number(total.toFixed(2)),
        scoreMax: max,
      },
      include: { answers: true },
    });

    return Response.json({
      attempt: {
        id: updated.id,
        status: updated.status,
        submittedAt: updated.submittedAt,
        scoreTotal: attempt.exam.releaseResults ? updated.scoreTotal : null,
        scoreMax: attempt.exam.releaseResults ? updated.scoreMax : null,
      },
    });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Submit failed", 400);
  }
}
