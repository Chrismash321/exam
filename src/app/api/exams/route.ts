import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { joinCode, jsonError } from "@/lib/utils";

export async function GET() {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);

  if (session.role === "LECTURER") {
    const exams = await prisma.exam.findMany({
      where: { createdById: session.id },
      include: { _count: { select: { questions: true, attempts: true } } },
      orderBy: { updatedAt: "desc" },
    });
    return Response.json({ exams });
  }

  const exams = await prisma.exam.findMany({
    where: { published: true },
    select: {
      id: true,
      title: true,
      moduleCode: true,
      joinCode: true,
      durationMinutes: true,
      startsAt: true,
      endsAt: true,
    },
    orderBy: { updatedAt: "desc" },
  });
  return Response.json({ exams });
}

const createSchema = z.object({
  title: z.string().min(2),
  description: z.string().optional(),
  moduleCode: z.string().min(2),
  durationMinutes: z.number().int().min(5).max(600),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  shuffleQuestions: z.boolean().optional(),
  releaseResults: z.boolean().optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);

  try {
    const body = createSchema.parse(await req.json());
    const exam = await prisma.exam.create({
      data: {
        title: body.title,
        description: body.description || "",
        moduleCode: body.moduleCode,
        joinCode: joinCode(body.moduleCode),
        durationMinutes: body.durationMinutes,
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        endsAt: body.endsAt ? new Date(body.endsAt) : null,
        shuffleQuestions: body.shuffleQuestions ?? false,
        releaseResults: body.releaseResults ?? false,
        createdById: session.id,
      },
    });
    return Response.json({ exam });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Create failed", 400);
  }
}
