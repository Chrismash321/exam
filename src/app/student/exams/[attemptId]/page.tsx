"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CodeEditor } from "@/components/CodeEditor";

type Question = {
  id: string;
  type: "MCQ" | "TEXT" | "CODE";
  prompt: string;
  points: number;
  options: Array<{ id: string; text: string }>;
  codeLanguage?: string | null;
  starterCode?: string | null;
  sampleTests?: Array<{ name: string; stdin?: string; expectedStdout: string }>;
};

type AnswerState = {
  questionId: string;
  mcqOptionId?: string | null;
  textResponse?: string | null;
  codeResponse?: string | null;
};

type AttemptPayload = {
  id: string;
  status: string;
  endsAt: string;
  answers: AnswerState[];
  exam: {
    title: string;
    moduleCode: string;
    questions: Question[];
  };
};

export default function ExamRunnerPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();
  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnswerState>>({});
  const [index, setIndex] = useState(0);
  const [saveStatus, setSaveStatus] = useState("Idle");
  const [error, setError] = useState("");
  const [now, setNow] = useState(Date.now());
  const [runOutput, setRunOutput] = useState("");
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const dirty = useRef(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/attempts/${attemptId}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to load attempt");
      return;
    }
    if (data.attempt.status !== "IN_PROGRESS") {
      router.replace(`/student/exams/${attemptId}/review`);
      return;
    }
    setAttempt(data.attempt);
    const map: Record<string, AnswerState> = {};
    for (const a of data.attempt.answers as AnswerState[]) {
      map[a.questionId] = a;
    }
    for (const q of data.attempt.exam.questions as Question[]) {
      if (!map[q.id]) {
        map[q.id] = {
          questionId: q.id,
          codeResponse: q.starterCode || "",
        };
      }
    }
    setAnswers(map);
  }, [attemptId, router]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const autosave = useCallback(async () => {
    if (!attempt || !dirty.current) return;
    setSaveStatus("Saving…");
    const res = await fetch(`/api/attempts/${attempt.id}/autosave`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: Object.values(answers) }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSaveStatus("Save failed — retrying");
      setError(data.error || "Autosave failed");
      return;
    }
    dirty.current = false;
    setSaveStatus(`Saved ${new Date(data.savedAt).toLocaleTimeString()}`);
  }, [answers, attempt]);

  useEffect(() => {
    const t = setInterval(() => {
      autosave();
    }, 12000);
    return () => clearInterval(t);
  }, [autosave]);

  useEffect(() => {
    const onBlur = () => autosave();
    window.addEventListener("blur", onBlur);
    return () => window.removeEventListener("blur", onBlur);
  }, [autosave]);

  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, []);

  const remainingMs = useMemo(() => {
    if (!attempt) return 0;
    return Math.max(0, new Date(attempt.endsAt).getTime() - now);
  }, [attempt, now]);

  useEffect(() => {
    if (attempt && remainingMs === 0) {
      // force submit when timer ends
      (async () => {
        await autosave();
        await fetch(`/api/attempts/${attempt.id}/submit`, { method: "POST" });
        router.replace(`/student/exams/${attempt.id}/review`);
      })();
    }
  }, [remainingMs, attempt, autosave, router]);

  function updateAnswer(questionId: string, patch: Partial<AnswerState>) {
    dirty.current = true;
    setSaveStatus("Unsaved changes");
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], questionId, ...patch },
    }));
  }

  async function runCode(mode: "sample" | "raw") {
    if (!attempt) return;
    const q = attempt.exam.questions[index];
    if (q.type !== "CODE") return;
    setRunning(true);
    setRunOutput("Running…");
    const res = await fetch(`/api/questions/${q.id}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        attemptId: attempt.id,
        code: answers[q.id]?.codeResponse || "",
        mode,
      }),
    });
    const data = await res.json();
    setRunning(false);
    if (!res.ok) {
      setRunOutput(data.error || "Run failed");
      return;
    }
    if (data.summary) {
      setRunOutput(
        data.summary.results
          .map(
            (r: { name: string; passed: boolean; stdout: string; stderr: string; expectedStdout: string }) =>
              `${r.passed ? "PASS" : "FAIL"} ${r.name}\nstdout:\n${r.stdout}\nexpected:\n${r.expectedStdout}\nstderr:\n${r.stderr}`
          )
          .join("\n---\n")
      );
    } else if (data.result) {
      setRunOutput(
        `exit ${data.result.exitCode}${data.result.timedOut ? " (timeout)" : ""}\nstdout:\n${data.result.stdout}\nstderr:\n${data.result.stderr}`
      );
    }
  }

  async function submit() {
    if (!attempt) return;
    if (!confirm("Submit final answers? You cannot edit after this.")) return;
    setSubmitting(true);
    await autosave();
    const res = await fetch(`/api/attempts/${attempt.id}/submit`, { method: "POST" });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error || "Submit failed");
      return;
    }
    router.push(`/student/exams/${attempt.id}/review`);
  }

  if (!attempt) {
    return <p className="text-[var(--muted)]">{error || "Loading exam…"}</p>;
  }

  const q = attempt.exam.questions[index];
  const mins = Math.floor(remainingMs / 60000);
  const secs = Math.floor((remainingMs % 60000) / 1000);

  return (
    <div className="space-y-4">
      <div className="card sticky top-[60px] z-10 p-4 flex flex-wrap items-center justify-between gap-3 bg-white/95 backdrop-blur">
        <div>
          <h1 className="text-xl font-bold">{attempt.exam.title}</h1>
          <p className="text-sm text-[var(--muted)]">{attempt.exam.moduleCode}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`badge ${remainingMs < 60000 ? "badge-danger" : "badge-warn"}`}>
            {mins}:{secs.toString().padStart(2, "0")} left
          </span>
          <span className="badge">{saveStatus}</span>
          <button className="btn btn-secondary" onClick={autosave}>
            Save now
          </button>
          <button className="btn btn-primary" disabled={submitting} onClick={submit}>
            {submitting ? "Submitting…" : "Final submit"}
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}

      <div className="flex flex-wrap gap-2">
        {attempt.exam.questions.map((qq, i) => (
          <button
            key={qq.id}
            className={`btn !py-1 ${i === index ? "btn-primary" : "btn-secondary"}`}
            onClick={() => setIndex(i)}
          >
            Q{i + 1}
          </button>
        ))}
      </div>

      <div className="card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <span className="badge">Q{index + 1}</span>
          <span className="badge">{q.type}</span>
          <span className="text-sm text-[var(--muted)]">{q.points} pts</span>
        </div>
        <p className="text-lg font-medium whitespace-pre-wrap">{q.prompt}</p>

        {q.type === "MCQ" && (
          <div className="space-y-2">
            {q.options.map((opt) => (
              <label
                key={opt.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--line)] p-3"
              >
                <input
                  type="radio"
                  name={q.id}
                  checked={answers[q.id]?.mcqOptionId === opt.id}
                  onChange={() => updateAnswer(q.id, { mcqOptionId: opt.id })}
                />
                <span className="mono font-semibold">{opt.id}.</span>
                <span>{opt.text}</span>
              </label>
            ))}
          </div>
        )}

        {q.type === "TEXT" && (
          <textarea
            className="textarea min-h-[220px]"
            value={answers[q.id]?.textResponse || ""}
            onChange={(e) => updateAnswer(q.id, { textResponse: e.target.value })}
            placeholder="Type your answer…"
          />
        )}

        {q.type === "CODE" && (
          <div className="space-y-3">
            <p className="text-sm text-[var(--muted)]">
              Language: <span className="mono">{q.codeLanguage}</span> · Run sample tests only (no AI)
            </p>
            <CodeEditor
              key={q.id}
              language={q.codeLanguage || "python"}
              value={answers[q.id]?.codeResponse || ""}
              onChange={(code) => updateAnswer(q.id, { codeResponse: code })}
            />
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" disabled={running} onClick={() => runCode("sample")}>
                {running ? "Running…" : "Run sample tests"}
              </button>
              <button className="btn btn-secondary" disabled={running} onClick={() => runCode("raw")}>
                Run code
              </button>
            </div>
            <pre className="mono min-h-[120px] overflow-auto rounded-xl bg-[#0f1a14] p-4 text-sm text-[#d7ffe8]">
              {runOutput || "Output will appear here"}
            </pre>
          </div>
        )}

        <div className="flex justify-between">
          <button
            className="btn btn-secondary"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
          >
            Previous
          </button>
          <button
            className="btn btn-secondary"
            disabled={index >= attempt.exam.questions.length - 1}
            onClick={() =>
              setIndex((i) => Math.min(attempt.exam.questions.length - 1, i + 1))
            }
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
