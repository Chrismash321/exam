import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  const { id } = await params;

  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      answers: true,
      exam: {
        include: { questions: { orderBy: { order: "asc" } } },
      },
      student: { select: { id: true, name: true, email: true } },
    },
  });
  if (!attempt) return jsonError("Not found", 404);

  const isOwnerStudent =
    session.role === "STUDENT" && attempt.studentId === session.id;
  const isOwnerLecturer =
    session.role === "LECTURER" && attempt.exam.createdById === session.id;
  if (!isOwnerStudent && !isOwnerLecturer) return jsonError("Forbidden", 403);

  if (isOwnerStudent) {
    const questions = attempt.exam.questions.map((q) => ({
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

    return Response.json({
      attempt: {
        id: attempt.id,
        status: attempt.status,
        startedAt: attempt.startedAt,
        endsAt: attempt.endsAt,
        submittedAt: attempt.submittedAt,
        scoreTotal: attempt.exam.releaseResults ? attempt.scoreTotal : null,
        scoreMax: attempt.exam.releaseResults ? attempt.scoreMax : null,
        answers: attempt.answers,
        exam: {
          id: attempt.exam.id,
          title: attempt.exam.title,
          moduleCode: attempt.exam.moduleCode,
          durationMinutes: attempt.exam.durationMinutes,
          releaseResults: attempt.exam.releaseResults,
          questions,
        },
      },
    });
  }

  // Lecturer full view
  return Response.json({ attempt });
}
