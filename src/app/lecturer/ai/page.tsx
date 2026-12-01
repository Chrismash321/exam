"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LecturerAIPage() {
  const router = useRouter();
  const [material, setMaterial] = useState("");
  const [moduleCode, setModuleCode] = useState("");
  const [questionCount, setQuestionCount] = useState(6);
  const [includeCode, setIncludeCode] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setMaterial((prev) => (prev ? `${prev}\n\n${text}` : text));
  }

  async function generate() {
    setLoading(true);
    setError("");
    const res = await fetch("/api/ai/generate-exam", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        material,
        moduleCode: moduleCode || undefined,
        questionCount,
        includeCode,
        saveAsDraft: true,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "AI generation failed");
      return;
    }
    router.push(`/lecturer/exams/${data.exam.id}`);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-3xl font-extrabold">AI exam upload</h1>
        <p className="text-[var(--muted)]">
          Lecturers only. Paste notes or upload a plain-text syllabus and AI drafts the paper.
          Students never see AI tools.
        </p>
      </div>

      <div className="card p-6 space-y-4">
        <div>
          <label className="label">Module code (optional)</label>
          <input
            className="input"
            value={moduleCode}
            onChange={(e) => setModuleCode(e.target.value)}
            placeholder="COS226"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label">Question count</label>
            <input
              className="input"
              type="number"
              min={3}
              max={15}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
            />
          </div>
          <label className="flex items-end gap-2 pb-3 text-sm">
            <input
              type="checkbox"
              checked={includeCode}
              onChange={(e) => setIncludeCode(e.target.checked)}
            />
            Include runnable code questions
          </label>
        </div>
        <div>
          <label className="label">Upload .txt / .md notes</label>
          <input className="input" type="file" accept=".txt,.md,.csv" onChange={onFile} />
        </div>
        <div>
          <label className="label">Material</label>
          <textarea
            className="textarea min-h-[260px]"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            placeholder="Paste lecture notes, outcomes, or past topics…"
          />
        </div>
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <button
          className="btn btn-primary"
          disabled={loading || material.trim().length < 40}
          onClick={generate}
        >
          {loading ? "Generating draft…" : "Generate exam draft"}
        </button>
      </div>
    </div>
  );
}
