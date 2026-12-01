import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function LecturerDashboard() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "LECTURER") redirect("/student");

  const exams = await prisma.exam.findMany({
    where: { createdById: session.id },
    include: { _count: { select: { questions: true, attempts: true } } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Lecturer dashboard</h1>
          <p className="text-[var(--muted)]">Create exams manually or with AI upload.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/lecturer/ai" className="btn btn-secondary">
            AI upload
          </Link>
          <Link href="/lecturer/exams/new" className="btn btn-primary">
            New exam
          </Link>
        </div>
      </div>

      <div className="grid gap-4">
        {exams.length === 0 && (
          <div className="card p-6 text-[var(--muted)]">
            No exams yet. Create one or generate from notes with AI.
          </div>
        )}
        {exams.map((exam) => (
          <div key={exam.id} className="card p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">{exam.title}</h2>
                <span className={exam.published ? "badge badge-ok" : "badge badge-warn"}>
                  {exam.published ? "Published" : "Draft"}
                </span>
              </div>
              <p className="text-sm text-[var(--muted)]">
                {exam.moduleCode} · join code <span className="mono font-semibold">{exam.joinCode}</span> ·{" "}
                {exam._count.questions} questions · {exam._count.attempts} attempts
              </p>
            </div>
            <div className="flex gap-2">
              <Link href={`/lecturer/exams/${exam.id}`} className="btn btn-secondary">
                Edit
              </Link>
              <Link href={`/lecturer/exams/${exam.id}/results`} className="btn btn-primary">
                Results
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
