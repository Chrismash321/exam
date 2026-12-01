"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type AttemptRow = {
  id: string;
  status: string;
  scoreTotal: number | null;
  scoreMax: number | null;
  submittedAt: string | null;
  student: { name: string; email: string };
  answers: Array<{
    id: string;
    questionId: string;
    textResponse: string | null;
    manualScore: number | null;
    autoScore: number | null;
    feedback: string | null;
    question?: { type: string; points: number; prompt: string };
  }>;
};

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const [attempts, setAttempts] = useState<AttemptRow[]>([]);
  const [examTitle, setExamTitle] = useState("");
  const [selected, setSelected] = useState<AttemptRow | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const [examRes, attRes] = await Promise.all([
      fetch(`/api/exams/${id}`),
      fetch(`/api/exams/${id}/attempts`),
    ]);
    const examData = await examRes.json();
    const attData = await attRes.json();
    if (!examRes.ok) {
      setError(examData.error || "Failed");
      return;
    }
    setExamTitle(examData.exam.title);
    const qMap = Object.fromEntries(
      (examData.exam.questions || []).map((q: { id: string; type: string; points: number; prompt: string }) => [
        q.id,
        q,
      ])
    );
    setAttempts(
      (attData.attempts || []).map((a: AttemptRow) => ({
        ...a,
        answers: a.answers.map((ans) => ({
          ...ans,
          question: qMap[ans.questionId],
        })),
      }))
    );
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function gradeText(answerId: string, manualScore: number, feedback: string) {
    const res = await fetch(`/api/answers/${answerId}/grade`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ manualScore, feedback }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Grade failed");
      return;
    }
    await load();
    setSelected((prev) => (prev ? { ...prev } : prev));
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Results</h1>
          <p className="text-[var(--muted)]">{examTitle}</p>
        </div>
        <Link href={`/lecturer/exams/${id}`} className="btn btn-secondary">
          Back to builder
        </Link>
      </div>
      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}

      <div className="card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--bg-accent)]">
            <tr>
              <th className="px-4 py-3">Student</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {attempts.map((a) => (
              <tr key={a.id} className="border-t border-[var(--line)]">
                <td className="px-4 py-3">
                  <div className="font-semibold">{a.student.name}</div>
                  <div className="text-[var(--muted)]">{a.student.email}</div>
                </td>
                <td className="px-4 py-3">{a.status}</td>
                <td className="px-4 py-3 mono">
                  {a.scoreTotal ?? "—"} / {a.scoreMax ?? "—"}
                </td>
                <td className="px-4 py-3">
                  {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : "—"}
                </td>
                <td className="px-4 py-3">
                  <button className="btn btn-secondary !py-1" onClick={() => setSelected(a)}>
                    Review
                  </button>
                </td>
              </tr>
            ))}
            {attempts.length === 0 && (
              <tr>
                <td className="px-4 py-6 text-[var(--muted)]" colSpan={5}>
                  No attempts yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">
              Review · {selected.student.name}
            </h2>
            <button className="btn btn-secondary" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>
          {selected.answers.map((ans) => (
            <div key={ans.id} className="rounded-xl border border-[var(--line)] p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="badge">{ans.question?.type || "?"}</span>
                <span className="text-sm text-[var(--muted)]">
                  auto {ans.autoScore ?? "—"} · manual {ans.manualScore ?? "—"}
                </span>
              </div>
              <p className="font-medium">{ans.question?.prompt}</p>
              {ans.question?.type === "TEXT" && (
                <>
                  <pre className="whitespace-pre-wrap rounded-lg bg-[var(--bg)] p-3 text-sm">
                    {ans.textResponse || "(empty)"}
                  </pre>
                  <TextGradeForm
                    max={ans.question.points}
                    initialScore={ans.manualScore ?? 0}
                    initialFeedback={ans.feedback || ""}
                    onSave={(score, feedback) => gradeText(ans.id, score, feedback)}
                  />
                </>
              )}
              {ans.question?.type !== "TEXT" && (
                <p className="text-sm text-[var(--muted)]">
                  Auto-graded. Open student attempt details if needed.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TextGradeForm({
  max,
  initialScore,
  initialFeedback,
  onSave,
}: {
  max: number;
  initialScore: number;
  initialFeedback: string;
  onSave: (score: number, feedback: string) => Promise<void>;
}) {
  const [score, setScore] = useState(initialScore);
  const [feedback, setFeedback] = useState(initialFeedback);
  const [saving, setSaving] = useState(false);

  return (
    <div className="grid gap-2 sm:grid-cols-[120px_1fr_auto]">
      <input
        className="input"
        type="number"
        min={0}
        max={max}
        step={0.5}
        value={score}
        onChange={(e) => setScore(Number(e.target.value))}
      />
      <input
        className="input"
        placeholder="Feedback"
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
      />
      <button
        className="btn btn-primary"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await onSave(score, feedback);
          setSaving(false);
        }}
      >
        Save grade
      </button>
    </div>
  );
}
