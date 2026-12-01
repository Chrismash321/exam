"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function NewExamPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    title: "",
    description: "",
    moduleCode: "",
    durationMinutes: 60,
    releaseResults: false,
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await fetch("/api/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(data.error || "Failed");
      return;
    }
    router.push(`/lecturer/exams/${data.exam.id}`);
  }

  return (
    <div className="mx-auto max-w-2xl card p-6">
      <h1 className="text-2xl font-bold">Create exam</h1>
      <form onSubmit={onSubmit} className="mt-6 space-y-4">
        <div>
          <label className="label">Title</label>
          <input
            className="input"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="label">Module code</label>
          <input
            className="input"
            value={form.moduleCode}
            onChange={(e) => setForm({ ...form, moduleCode: e.target.value })}
            required
          />
        </div>
        <div>
          <label className="label">Description</label>
          <textarea
            className="textarea"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>
        <div>
          <label className="label">Duration (minutes)</label>
          <input
            className="input"
            type="number"
            min={5}
            value={form.durationMinutes}
            onChange={(e) =>
              setForm({ ...form, durationMinutes: Number(e.target.value) })
            }
            required
          />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.releaseResults}
            onChange={(e) => setForm({ ...form, releaseResults: e.target.checked })}
          />
          Release results to students immediately after submit
        </label>
        {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? "Creating…" : "Create draft"}
        </button>
      </form>
    </div>
  );
}
