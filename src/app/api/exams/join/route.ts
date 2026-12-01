import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

const schema = z.object({ joinCode: z.string().min(3) });

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "STUDENT") return jsonError("Students only", 403);

  try {
    const { joinCode } = schema.parse(await req.json());
    const exam = await prisma.exam.findUnique({
      where: { joinCode: joinCode.trim().toUpperCase() },
      include: { _count: { select: { questions: true } } },
    });
    if (!exam || !exam.published) return jsonError("Invalid or unpublished join code", 404);

    const now = new Date();
    if (exam.startsAt && now < exam.startsAt) return jsonError("Exam not open yet", 403);
    if (exam.endsAt && now > exam.endsAt) return jsonError("Exam window closed", 403);

    return Response.json({
      exam: {
        id: exam.id,
        title: exam.title,
        moduleCode: exam.moduleCode,
        durationMinutes: exam.durationMinutes,
        questionCount: exam._count.questions,
      },
    });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Join failed", 400);
  }
}
