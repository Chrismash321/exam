import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", db: "ok", time: new Date().toISOString() });
  } catch (error) {
    return Response.json(
      {
        status: "error",
        db: "error",
        detail: error instanceof Error ? error.message : "unknown",
        time: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
