import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);
  const { id } = await params;

  const exam = await prisma.exam.findUnique({ where: { id } });
  if (!exam || exam.createdById !== session.id) return jsonError("Not found", 404);

  const attempts = await prisma.attempt.findMany({
    where: { examId: id },
    include: {
      student: { select: { id: true, name: true, email: true } },
      answers: true,
    },
    orderBy: { submittedAt: "desc" },
  });

  return Response.json({ attempts });
}
