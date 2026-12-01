import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { getSession } from "@/lib/auth";
import "./globals.css";

const display = IBM_Plex_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const mono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "ExamForge",
  description: "Examination system with MCQ, text, and runnable code questions",
};

export const viewport = { width: "device-width", initialScale: 1 };

// ExamForge is fully dynamic (auth cookies + live DB checks).
// Force SSR so Next.js doesn't try to prerender pages that read cookies().
export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getSession();
  return (
    <html lang="en" className={`${display.variable} ${mono.variable} h-full`}>
      <body className="min-h-full antialiased">
        <AppShell user={user}>{children}</AppShell>
      </body>
    </html>
  );
}
