import Link from "next/link";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

const DEMO_CODES = [
  { code: "COS101-DEMO", title: "Intro Programming Checkpoint", meta: "45 min · MCQ + TEXT + Python/JS code" },
  { code: "JAVA-PYTHON", title: "Java & Python Coding Challenge", meta: "30 min · Java + Python stdin/stdout challenges" },
  { code: "COS201-SPRINT", title: "Data Structures Sprint", meta: "20 min · stacks/queues + reverse-array code" },
  { code: "COS301-SQL", title: "Databases & SQL Basics", meta: "30 min · theory only, results hidden until lecturer marks" },
  { code: "WEB101-FRONT", title: "Web Dev: HTML, CSS & JS", meta: "25 min · DOM + JS string-reverse code" },
];

export default async function DemoCodesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "STUDENT") redirect("/lecturer");

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="card p-6">
        <h1 className="text-2xl font-bold">Demo exams</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Tap a code to copy thinking, then paste it on{" "}
          <Link href="/student/join">Join exam</Link>.
        </p>
      </div>
      <div className="space-y-3">
        {DEMO_CODES.map((d) => (
          <div key={d.code} className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <code className="mono text-lg font-bold">{d.code}</code>
              <Link href="/student/join" className="btn btn-secondary !py-1">
                Join →
              </Link>
            </div>
            <p className="mt-1 font-semibold">{d.title}</p>
            <p className="text-sm text-[var(--muted)]">{d.meta}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-[var(--muted)]">
        Lecturer note: <span className="mono">COS102-AI</span> is a draft — students can&apos;t join it
        until a lecturer publishes it.
      </p>
    </div>
  );
}
