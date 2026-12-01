import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

const questionSchema = z.object({
  type: z.enum(["MCQ", "TEXT", "CODE"]),
  prompt: z.string().min(1),
  points: z.number().positive().default(1),
  order: z.number().int().optional(),
  options: z.array(z.object({ id: z.string(), text: z.string() })).optional(),
  correctOptionId: z.string().optional(),
  textRubric: z.string().optional(),
  codeLanguage: z.enum(["javascript", "python", "java"]).optional(),
  starterCode: z.string().optional(),
  sampleTests: z
    .array(
      z.object({
        name: z.string(),
        stdin: z.string().optional(),
        expectedStdout: z.string(),
      })
    )
    .optional(),
  hiddenTests: z
    .array(
      z.object({
        name: z.string(),
        stdin: z.string().optional(),
        expectedStdout: z.string(),
      })
    )
    .optional(),
});

export async function POST(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);
  const { id } = await params;

  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam || exam.createdById !== session.id) return jsonError("Not found", 404);

  try {
    const body = questionSchema.parse(await req.json());
    const count = await prisma.question.count({ where: { examId: id } });

    if (body.type === "MCQ") {
      if (!body.options?.length || !body.correctOptionId) {
        return jsonError("MCQ requires options and correctOptionId");
      }
    }
    if (body.type === "CODE" && !body.codeLanguage) {
      return jsonError("CODE requires codeLanguage");
    }

    const question = await prisma.question.create({
      data: {
        examId: id,
        type: body.type,
        prompt: body.prompt,
        points: body.points,
        order: body.order ?? count + 1,
        optionsJson: body.options ? JSON.stringify(body.options) : null,
        correctOptionId: body.correctOptionId || null,
        textRubric: body.textRubric || null,
        codeLanguage: body.codeLanguage || null,
        starterCode: body.starterCode || null,
        sampleTestsJson: body.sampleTests ? JSON.stringify(body.sampleTests) : null,
        hiddenTestsJson: body.hiddenTests ? JSON.stringify(body.hiddenTests) : null,
      },
    });
    return Response.json({ question });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Create question failed", 400);
  }
}
