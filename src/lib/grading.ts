import type { Answer, Question } from "@prisma/client";
import { runTests, type CodeTest } from "./code-runner";

function parseTests(raw?: string | null): CodeTest[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function gradeQuestion(
  question: Question,
  answer: Partial<Answer> & {
    mcqOptionId?: string | null;
    textResponse?: string | null;
    codeResponse?: string | null;
  }
) {
  if (question.type === "MCQ") {
    const correct =
      !!answer.mcqOptionId && answer.mcqOptionId === question.correctOptionId;
    return {
      autoScore: correct ? question.points : 0,
      manualScore: null as number | null,
      runResultJson: null as string | null,
    };
  }

  if (question.type === "TEXT") {
    return {
      autoScore: null as number | null,
      manualScore: answer.manualScore ?? null,
      runResultJson: null as string | null,
    };
  }

  // CODE
  const language = (question.codeLanguage || "python") as
    | "javascript"
    | "python"
    | "java";
  const code = answer.codeResponse || "";
  const hidden = parseTests(question.hiddenTestsJson);
  const sample = parseTests(question.sampleTestsJson);
  const tests = hidden.length ? hidden : sample;

  if (!code.trim() || tests.length === 0) {
    return {
      autoScore: 0,
      manualScore: null as number | null,
      runResultJson: JSON.stringify({ passed: 0, total: tests.length, results: [] }),
    };
  }

  const summary = await runTests(language, code, tests);
  const ratio = summary.total ? summary.passed / summary.total : 0;
  return {
    autoScore: Number((ratio * question.points).toFixed(2)),
    manualScore: null as number | null,
    runResultJson: JSON.stringify(summary),
  };
}

export function finalScoreForAnswer(answer: {
  autoScore?: number | null;
  manualScore?: number | null;
}) {
  if (answer.manualScore != null) return answer.manualScore;
  if (answer.autoScore != null) return answer.autoScore;
  return 0;
}
