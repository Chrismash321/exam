import Link from "next/link";
import type { SessionUser } from "@/lib/auth";
import { LogoutButton } from "./LogoutButton";

export function AppShell({
  user,
  children,
}: {
  user: SessionUser | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="text-lg font-extrabold tracking-tight">
            Exam<span className="text-[var(--brand)]">Forge</span>
          </Link>
          <nav className="flex items-center gap-3 text-sm font-medium">
            {!user && (
              <>
                <Link href="/login">Log in</Link>
                <Link href="/register" className="btn btn-primary !py-2">
                  Register
                </Link>
              </>
            )}
            {user?.role === "LECTURER" && (
              <>
                <Link href="/lecturer">Dashboard</Link>
                <Link href="/lecturer/ai">AI Upload</Link>
              </>
            )}
            {user?.role === "STUDENT" && (
              <>
                <Link href="/student">Dashboard</Link>
                <Link href="/student/join">Join exam</Link>
              </>
            )}
            {user && <LogoutButton name={user.name} />}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
