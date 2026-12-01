import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function StudentDashboard() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "STUDENT") redirect("/lecturer");

  const attempts = await prisma.attempt.findMany({
    where: { studentId: session.id },
    include: {
      exam: { select: { title: true, moduleCode: true, releaseResults: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Student dashboard</h1>
          <p className="text-[var(--muted)]">
            Join an exam, write your answers, and run your code. Everything autosaves.
          </p>
        </div>
        <Link href="/student/join" className="btn btn-primary">
          Join exam
        </Link>
      </div>

      <div className="grid gap-3">
        {attempts.length === 0 && (
          <div className="card p-6 text-[var(--muted)]">No attempts yet.</div>
        )}
        {attempts.map((a) => (
          <div key={a.id} className="card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{a.exam.title}</h2>
              <p className="text-sm text-[var(--muted)]">
                {a.exam.moduleCode} · {a.status}
                {a.exam.releaseResults && a.scoreTotal != null
                  ? ` · score ${a.scoreTotal}/${a.scoreMax}`
                  : ""}
              </p>
            </div>
            {a.status === "IN_PROGRESS" ? (
              <Link href={`/student/exams/${a.id}`} className="btn btn-primary">
                Continue
              </Link>
            ) : (
              <Link href={`/student/exams/${a.id}/review`} className="btn btn-secondary">
                Review
              </Link>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
