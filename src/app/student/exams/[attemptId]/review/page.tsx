"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

export default function ReviewPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [data, setData] = useState<{
    status: string;
    submittedAt?: string | null;
    scoreTotal?: number | null;
    scoreMax?: number | null;
    exam: { title: string; releaseResults: boolean };
  } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const res = await fetch(`/api/attempts/${attemptId}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed");
        return;
      }
      setData(json.attempt);
    })();
  }, [attemptId]);

  if (!data) return <p className="text-[var(--muted)]">{error || "Loading…"}</p>;

  return (
    <div className="mx-auto max-w-xl card p-6 space-y-4">
      <h1 className="text-2xl font-bold">Attempt submitted</h1>
      <p className="text-[var(--muted)]">{data.exam.title}</p>
      <div className="rounded-xl bg-[var(--bg)] p-4 space-y-1">
        <p>
          Status: <strong>{data.status}</strong>
        </p>
        <p>
          Submitted:{" "}
          {data.submittedAt ? new Date(data.submittedAt).toLocaleString() : "—"}
        </p>
        {data.exam.releaseResults ? (
          <p className="mono text-lg font-bold">
            Score: {data.scoreTotal ?? "—"} / {data.scoreMax ?? "—"}
          </p>
        ) : (
          <p className="text-sm text-[var(--muted)]">
            Results are hidden until your lecturer releases them.
          </p>
        )}
      </div>
      <Link href="/student" className="btn btn-primary">
        Back to dashboard
      </Link>
    </div>
  );
}
