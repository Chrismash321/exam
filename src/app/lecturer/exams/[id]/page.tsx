"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CodeEditor } from "@/components/CodeEditor";

type Question = {
  id: string;
  type: "MCQ" | "TEXT" | "CODE";
  prompt: string;
  points: number;
  order: number;
  optionsJson?: string | null;
  correctOptionId?: string | null;
  codeLanguage?: string | null;
  starterCode?: string | null;
};

type Exam = {
  id: string;
  title: string;
  description: string;
  moduleCode: string;
  joinCode: string;
  durationMinutes: number;
  published: boolean;
  releaseResults: boolean;
  questions: Question[];
};

export default function ExamBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [exam, setExam] = useState<Exam | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [adding, setAdding] = useState<"MCQ" | "TEXT" | "CODE" | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/exams/${id}`);
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to load");
      return;
    }
    setExam(data.exam);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function togglePublish() {
    if (!exam) return;
    const res = await fetch(`/api/exams/${exam.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !exam.published }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Publish failed");
      return;
    }
    setMsg(data.exam.published ? "Exam published" : "Exam unpublished");
    load();
  }

  async function addQuestion(type: "MCQ" | "TEXT" | "CODE") {
    setAdding(type);
    setError("");
    const payload =
      type === "MCQ"
        ? {
            type,
            prompt: "New multiple choice question",
            points: 1,
            options: [
              { id: "A", text: "Option A" },
              { id: "B", text: "Option B" },
              { id: "C", text: "Option C" },
              { id: "D", text: "Option D" },
            ],
            correctOptionId: "A",
          }
        : type === "TEXT"
          ? {
              type,
              prompt: "Explain your answer in plain text.",
              points: 5,
              textRubric: "Clarity and correctness",
            }
          : {
              type,
              prompt: "Write a function that returns the sum of two numbers. Read a and b from stdin.",
              points: 5,
              codeLanguage: "python",
              starterCode: "a, b = map(int, input().split())\nprint(a + b)\n",
              sampleTests: [{ name: "sample1", stdin: "2 3\n", expectedStdout: "5\n" }],
              hiddenTests: [{ name: "hidden1", stdin: "10 20\n", expectedStdout: "30\n" }],
            };

    const res = await fetch(`/api/exams/${id}/questions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setAdding(null);
    if (!res.ok) {
      setError(data.error || "Add failed");
      return;
    }
    load();
  }

  async function saveQuestion(q: Question, patch: Record<string, unknown>) {
    const res = await fetch(`/api/questions/${q.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Save failed");
      return;
    }
    setMsg("Question saved");
    load();
  }

  async function deleteQuestion(qid: string) {
    if (!confirm("Delete this question?")) return;
    await fetch(`/api/questions/${qid}`, { method: "DELETE" });
    load();
  }

  if (!exam) {
    return <p className="text-[var(--muted)]">{error || "Loading exam…"}</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="badge mb-2">{exam.moduleCode}</p>
          <h1 className="text-3xl font-extrabold">{exam.title}</h1>
          <p className="text-[var(--muted)]">
            Join code <span className="mono font-semibold">{exam.joinCode}</span> ·{" "}
            {exam.durationMinutes} min
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/lecturer/exams/${exam.id}/results`} className="btn btn-secondary">
            Results
          </Link>
          <button className="btn btn-primary" onClick={togglePublish}>
            {exam.published ? "Unpublish" : "Publish"}
          </button>
          <button className="btn btn-secondary" onClick={() => router.push("/lecturer")}>
            Back
          </button>
        </div>
      </div>

      {(msg || error) && (
        <p className={`text-sm ${error ? "text-[var(--danger)]" : "text-[var(--ok)]"}`}>
          {error || msg}
        </p>
      )}

      <div className="card p-4 flex flex-wrap gap-2">
        <button className="btn btn-secondary" disabled={!!adding} onClick={() => addQuestion("MCQ")}>
          {adding === "MCQ" ? "Adding…" : "+ MCQ"}
        </button>
        <button className="btn btn-secondary" disabled={!!adding} onClick={() => addQuestion("TEXT")}>
          {adding === "TEXT" ? "Adding…" : "+ Text"}
        </button>
        <button className="btn btn-secondary" disabled={!!adding} onClick={() => addQuestion("CODE")}>
          {adding === "CODE" ? "Adding…" : "+ Code"}
        </button>
      </div>

      <div className="space-y-4">
        {exam.questions.map((q, idx) => (
          <QuestionEditor
            key={q.id}
            index={idx}
            question={q}
            onSave={saveQuestion}
            onDelete={deleteQuestion}
          />
        ))}
        {exam.questions.length === 0 && (
          <div className="card p-6 text-[var(--muted)]">No questions yet.</div>
        )}
      </div>
    </div>
  );
}

function QuestionEditor({
  index,
  question,
  onSave,
  onDelete,
}: {
  index: number;
  question: Question;
  onSave: (q: Question, patch: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const options = question.optionsJson
    ? (JSON.parse(question.optionsJson) as Array<{ id: string; text: string }>)
    : [];
  const [prompt, setPrompt] = useState(question.prompt);
  const [points, setPoints] = useState(question.points);
  const [correctOptionId, setCorrectOptionId] = useState(question.correctOptionId || "A");
  const [optionTexts, setOptionTexts] = useState(options);
  const [starterCode, setStarterCode] = useState(question.starterCode || "");
  const [codeLanguage, setCodeLanguage] = useState(question.codeLanguage || "python");

  useEffect(() => {
    setPrompt(question.prompt);
    setPoints(question.points);
    setCorrectOptionId(question.correctOptionId || "A");
    setOptionTexts(
      question.optionsJson
        ? JSON.parse(question.optionsJson)
        : []
    );
    setStarterCode(question.starterCode || "");
    setCodeLanguage(question.codeLanguage || "python");
  }, [question]);

  return (
    <div className="card p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="badge">Q{index + 1}</span>
          <span className="badge">{question.type}</span>
        </div>
        <button className="btn btn-danger !py-1" onClick={() => onDelete(question.id)}>
          Delete
        </button>
      </div>
      <div>
        <label className="label">Prompt</label>
        <textarea className="textarea" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
      </div>
      <div className="max-w-[160px]">
        <label className="label">Points</label>
        <input
          className="input"
          type="number"
          min={0.5}
          step={0.5}
          value={points}
          onChange={(e) => setPoints(Number(e.target.value))}
        />
      </div>

      {question.type === "MCQ" && (
        <div className="space-y-2">
          {optionTexts.map((opt, i) => (
            <div key={opt.id} className="flex items-center gap-2">
              <input
                type="radio"
                name={`correct-${question.id}`}
                checked={correctOptionId === opt.id}
                onChange={() => setCorrectOptionId(opt.id)}
              />
              <span className="mono w-6">{opt.id}</span>
              <input
                className="input"
                value={opt.text}
                onChange={(e) => {
                  const next = [...optionTexts];
                  next[i] = { ...opt, text: e.target.value };
                  setOptionTexts(next);
                }}
              />
            </div>
          ))}
          <p className="text-xs text-[var(--muted)]">Selected radio = correct answer</p>
        </div>
      )}

      {question.type === "CODE" && (
        <div className="space-y-3">
          <div>
            <label className="label">Language</label>
            <select
              className="select"
              value={codeLanguage}
              onChange={(e) => setCodeLanguage(e.target.value)}
            >
              <option value="python">Python</option>
              <option value="java">Java</option>
              <option value="javascript">JavaScript</option>
            </select>
          </div>
          <div>
            <label className="label">Starter code</label>
            <CodeEditor
              language={codeLanguage}
              value={starterCode}
              onChange={setStarterCode}
              minHeight={160}
            />
          </div>
        </div>
      )}

      <button
        className="btn btn-primary"
        onClick={() =>
          onSave(question, {
            prompt,
            points,
            correctOptionId: question.type === "MCQ" ? correctOptionId : undefined,
            options: question.type === "MCQ" ? optionTexts : undefined,
            codeLanguage: question.type === "CODE" ? codeLanguage : undefined,
            starterCode: question.type === "CODE" ? starterCode : undefined,
          })
        }
      >
        Save question
      </button>
    </div>
  );
}
