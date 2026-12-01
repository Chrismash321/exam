import Link from "next/link";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function HomePage() {
  const user = await getSession();
  if (user?.role === "LECTURER") redirect("/lecturer");
  if (user?.role === "STUDENT") redirect("/student");

  return (
    <section className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
      <div>
        <p className="badge mb-4">Exam platform</p>
        <h1 className="max-w-xl text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
          Exams that save themselves — MCQ, text, and live code.
        </h1>
        <p className="mt-4 max-w-lg text-lg text-[var(--muted)]">
          Lecturers build or AI-generate papers. Students write answers with continuous
          autosave and in-app code execution (Java, Python, JavaScript).
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/register" className="btn btn-primary">
            Get started
          </Link>
          <Link href="/login" className="btn btn-secondary">
            Log in
          </Link>
        </div>
      </div>
      <div className="card p-6">
        <h2 className="text-lg font-bold">What you get</h2>
        <ul className="mt-4 space-y-3 text-[var(--muted)]">
          <li>• Mixed question types: MCQ, plain text, code</li>
          <li>• Code runs inside the app (Java · Python · JavaScript)</li>
          <li>• Autosave so student scripts are not lost</li>
          <li>• AI only for lecturers when uploading/building tests</li>
          <li>• Students get zero AI assistance during exams</li>
        </ul>
      </div>
    </section>
  );
}
