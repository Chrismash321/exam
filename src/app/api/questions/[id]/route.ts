import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

const updateSchema = z.object({
  prompt: z.string().min(1).optional(),
  points: z.number().positive().optional(),
  order: z.number().int().optional(),
  options: z.array(z.object({ id: z.string(), text: z.string() })).optional(),
  correctOptionId: z.string().optional().nullable(),
  textRubric: z.string().optional().nullable(),
  codeLanguage: z.enum(["javascript", "python", "java"]).optional().nullable(),
  starterCode: z.string().optional().nullable(),
  sampleTests: z
    .array(
      z.object({
        name: z.string(),
        stdin: z.string().optional(),
        expectedStdout: z.string(),
      })
    )
    .optional()
    .nullable(),
  hiddenTests: z
    .array(
      z.object({
        name: z.string(),
        stdin: z.string().optional(),
        expectedStdout: z.string(),
      })
    )
    .optional()
    .nullable(),
});

async function assertLecturerOwnsQuestion(questionId: string, userId: string) {
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: { exam: true },
  });
  if (!question || question.exam.createdById !== userId) return null;
  return question;
}

export async function PUT(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);
  const { id } = await params;

  const existing = await assertLecturerOwnsQuestion(id, session.id);
  if (!existing) return jsonError("Not found", 404);

  try {
    const body = updateSchema.parse(await req.json());
    const question = await prisma.question.update({
      where: { id },
      data: {
        prompt: body.prompt,
        points: body.points,
        order: body.order,
        optionsJson:
          body.options === undefined ? undefined : JSON.stringify(body.options),
        correctOptionId: body.correctOptionId,
        textRubric: body.textRubric,
        codeLanguage: body.codeLanguage,
        starterCode: body.starterCode,
        sampleTestsJson:
          body.sampleTests === undefined
            ? undefined
            : body.sampleTests
              ? JSON.stringify(body.sampleTests)
              : null,
        hiddenTestsJson:
          body.hiddenTests === undefined
            ? undefined
            : body.hiddenTests
              ? JSON.stringify(body.hiddenTests)
              : null,
      },
    });
    return Response.json({ question });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Update failed", 400);
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);
  const { id } = await params;

  const existing = await assertLecturerOwnsQuestion(id, session.id);
  if (!existing) return jsonError("Not found", 404);
  await prisma.question.delete({ where: { id } });
  return Response.json({ ok: true });
}
