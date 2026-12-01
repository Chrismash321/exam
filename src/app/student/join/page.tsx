"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function JoinExamPage() {
  const router = useRouter();
  const [joinCode, setJoinCode] = useState("");
  const [info, setInfo] = useState<{
    id: string;
    title: string;
    moduleCode: string;
    durationMinutes: number;
    questionCount: number;
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setInfo(null);
    const res = await fetch("/api/exams/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ joinCode }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Join failed");
      return;
    }
    setInfo(data.exam);
  }

  async function start() {
    if (!info) return;
    setLoading(true);
    const res = await fetch("/api/attempts/start", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examId: info.id }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Could not start");
      return;
    }
    router.push(`/student/exams/${data.attempt.id}`);
  }

  return (
    <div className="mx-auto max-w-lg card p-6 space-y-4">
      <h1 className="text-2xl font-bold">Join exam</h1>
      <p className="text-sm text-[var(--muted)]">
        Demo codes: <code className="mono">COS101-DEMO</code> ·{" "}
        <code className="mono">JAVA-PYTHON</code> · <code className="mono">COS201-SPRINT</code> ·{" "}
        <code className="mono">WEB101-FRONT</code>
      </p>
      <form onSubmit={lookup} className="space-y-3">
        <div>
          <label className="label">Join code</label>
          <input
            className="input mono"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="COS226-AB12"
            required
          />
        </div>
        <button className="btn btn-secondary" disabled={loading}>
          Find exam
        </button>
      </form>
      {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
      {info && (
        <div className="rounded-xl border border-[var(--line)] p-4 space-y-3">
          <div>
            <h2 className="font-bold">{info.title}</h2>
            <p className="text-sm text-[var(--muted)]">
              {info.moduleCode} · {info.durationMinutes} min · {info.questionCount} questions
            </p>
          </div>
          <button className="btn btn-primary" onClick={start} disabled={loading}>
            {loading ? "Starting…" : "Start attempt"}
          </button>
        </div>
      )}
    </div>
  );
}
