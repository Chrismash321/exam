import { z } from "zod";
import { getSession } from "@/lib/auth";
import { executeCode, runTests, type CodeTest } from "@/lib/code-runner";
import { prisma } from "@/lib/prisma";
import { jsonError, safeJson } from "@/lib/utils";

type Params = { params: Promise<{ id: string }> };

const schema = z.object({
  attemptId: z.string(),
  code: z.string().min(1).max(50000),
  stdin: z.string().optional(),
  mode: z.enum(["raw", "sample"]).default("sample"),
});

/**
 * Student code execution — NO AI involved.
 * Runs only sample tests (never hidden tests).
 */
export async function POST(req: Request, { params }: Params) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "STUDENT") return jsonError("Forbidden", 403);
  const { id } = await params;

  try {
    const body = schema.parse(await req.json());
    const attempt = await prisma.attempt.findUnique({ where: { id: body.attemptId } });
    if (!attempt || attempt.studentId !== session.id) return jsonError("Not found", 404);
    if (attempt.status !== "IN_PROGRESS") return jsonError("Attempt locked", 403);
    if (new Date() > attempt.endsAt) return jsonError("Time is up", 403);

    const question = await prisma.question.findUnique({ where: { id } });
    if (!question || question.examId !== attempt.examId || question.type !== "CODE") {
      return jsonError("Invalid code question", 400);
    }

    const language = (question.codeLanguage || "python") as
      | "javascript"
      | "python"
      | "java";

    if (body.mode === "raw") {
      const result = await executeCode(language, body.code, body.stdin || "");
      return Response.json({ result });
    }

    const sampleTests = safeJson(question.sampleTestsJson, [] as CodeTest[]);
    const summary = await runTests(language, body.code, sampleTests);
    return Response.json({ summary });
  } catch (e) {
    return jsonError(e instanceof Error ? e.message : "Run failed", 400);
  }
}
