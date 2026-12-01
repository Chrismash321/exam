import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  const { id } = await params;

  const exam = await prisma.exam.findUnique({
    where: { id },
    include: {
      questions: { orderBy: { order: "asc" } },
      _count: { select: { attempts: true } },
    },
  });
  if (!exam) return jsonError("Exam not found", 404);

  if (session.role === "LECTURER") {
    if (exam.createdById !== session.id) return jsonError("Forbidden", 403);
    return Response.json({ exam });
  }

  // Students never get hidden tests / correct answers
  if (!exam.published) return jsonError("Exam not published", 403);
  return Response.json({
    exam: {
      ...exam,
      questions: exam.questions.map((q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        points: q.points,
        order: q.order,
        optionsJson: q.optionsJson,
        textRubric: undefined,
        codeLanguage: q.codeLanguage,
        starterCode: q.starterCode,
        sampleTestsJson: q.sampleTestsJson,
        // strip:
        correctOptionId: undefined,
        hiddenTestsJson: undefined,
      })),
    },
  });
}

const updateSchema = z.object({
  title: z.string().min(2).optional(),
  description: z.string().optional(),
  moduleCode: z.string().min(2).optional(),
  durationMinutes: z.number().int().min(5).max(600).optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  shuffleQuestions: z.boolean().optional(),
  releaseResults: z.boolean().optional(),
  published: z.boolean().optional(),
});

export async function PUT(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);
  const { id } = await params;

  const existing = await prisma.exam.findUnique({ where: { id } });
  if (!existing || existing.createdById !== session.id) {
    return jsonError("Not found", 404);
  }

  try {
    const body = updateSchema.parse(await req.json());
    const exam = await prisma.exam.update({
      where: { id },
      data: {
        ...body,
        startsAt:
          body.startsAt === undefined
            ? undefined
            : body.startsAt
              ? new Date(body.startsAt)
              : null,
        endsAt:
          body.endsAt === undefined
            ? undefined
            : body.endsAt
              ? new Date(body.endsAt)
              : null,
      },
    });
    return Response.json({ exam });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Update failed", 400);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);
  const { id } = await params;

  const existing = await prisma.exam.findUnique({ where: { id } });
  if (!existing || existing.createdById !== session.id) {
    return jsonError("Not found", 404);
  }
  await prisma.exam.delete({ where: { id } });
  return Response.json({ ok: true });
}
