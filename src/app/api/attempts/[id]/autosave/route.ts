import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string(),
      mcqOptionId: z.string().nullable().optional(),
      textResponse: z.string().nullable().optional(),
      codeResponse: z.string().nullable().optional(),
    })
  ),
});

export async function PUT(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "STUDENT") return jsonError("Forbidden", 403);
  const { id } = await params;

  const attempt = await prisma.attempt.findUnique({ where: { id } });
  if (!attempt || attempt.studentId !== session.id) return jsonError("Not found", 404);
  if (attempt.status !== "IN_PROGRESS") return jsonError("Attempt locked", 403);

  const now = new Date();
  if (now > attempt.endsAt) {
    await prisma.attempt.update({
      where: { id },
      data: { status: "EXPIRED" },
    });
    return jsonError("Time is up", 403);
  }

  try {
    const body = schema.parse(await req.json());

    await prisma.$transaction(
      body.answers.map((a) =>
        prisma.answer.upsert({
          where: {
            attemptId_questionId: {
              attemptId: id,
              questionId: a.questionId,
            },
          },
          create: {
            attemptId: id,
            questionId: a.questionId,
            mcqOptionId: a.mcqOptionId ?? null,
            textResponse: a.textResponse ?? null,
            codeResponse: a.codeResponse ?? null,
          },
          update: {
            mcqOptionId: a.mcqOptionId ?? null,
            textResponse: a.textResponse ?? null,
            codeResponse: a.codeResponse ?? null,
          },
        })
      )
    );

    const snapshot = Object.fromEntries(
      body.answers.map((a) => [a.questionId, a])
    );

    await prisma.attempt.update({
      where: { id },
      data: { answersJson: JSON.stringify(snapshot) },
    });

    return Response.json({
      ok: true,
      savedAt: new Date().toISOString(),
    });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Autosave failed", 400);
  }
}
