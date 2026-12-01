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
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  function append(text: string) {
    setMaterial((prev) => (prev ? `${prev}\n\n${text}` : text));
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    setInfo("");

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      append(await file.text());
      setInfo(`Added text from ${file.name}.`);
      input.value = "";
      return;
    }

    setReading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/ai/extract-pdf", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not read the PDF.");
        return;
      }
      append(data.text);
      setInfo(
        `Extracted ${data.chars.toLocaleString()} characters from ${data.pages} page${
          data.pages === 1 ? "" : "s"
        } of ${data.fileName}. Review it below, then generate.`
      );
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setReading(false);
      input.value = "";
    }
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
          Lecturers only. Upload a PDF (slides, notes, past paper) or paste text and AI drafts the
          paper. Students never see AI tools.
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
          <label className="label">Upload PDF, .txt or .md (max 10 MB for PDF)</label>
          <input
            className="input"
            type="file"
            accept=".pdf,application/pdf,.txt,.md,.csv"
            onChange={onFile}
            disabled={reading}
          />
          {reading && (
            <p className="mt-2 text-sm text-[var(--muted)]">Reading PDF…</p>
          )}
          {info && <p className="mt-2 text-sm text-[var(--ok)]">{info}</p>}
        </div>
        <div>
          <label className="label">Material</label>
          <textarea
            className="textarea min-h-[260px]"
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            placeholder="Paste lecture notes, outcomes, or past topics — or upload a PDF above."
          />
          <p className="mt-1 text-xs text-[var(--muted)]">
            {material.length.toLocaleString()} characters · the first 20,000 are sent to the AI.
          </p>
        </div>
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <button
          className="btn btn-primary"
          disabled={loading || reading || material.trim().length < 40}
          onClick={generate}
        >
          {loading ? "Generating draft…" : "Generate exam draft"}
        </button>
      </div>
    </div>
  );
}
