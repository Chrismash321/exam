import { extractText, getDocumentProxy } from "unpdf";
import { getSession } from "@/lib/auth";
import { jsonError } from "@/lib/utils";

export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Lecturer-only: extract plain text from an uploaded PDF so it can be
 * reviewed and used as material for AI exam generation.
 */
export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return jsonError("Unauthorized", 401);
  if (session.role !== "LECTURER") return jsonError("Forbidden", 403);

  if (typeof (globalThis as { Iterator?: unknown }).Iterator === "undefined") {
    return jsonError(
      `PDF reading needs Node 22 or newer (server is running ${process.version}). Upgrade Node or redeploy.`,
      500
    );
  }

  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError("No file uploaded.");

    const isPdf =
      file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) return jsonError("Only PDF files are supported.");
    if (file.size === 0) return jsonError("The PDF is empty.");
    if (file.size > MAX_BYTES) return jsonError("PDF too large (max 10 MB).");

    const buffer = new Uint8Array(await file.arrayBuffer());
    const pdf = await getDocumentProxy(buffer);
    const { totalPages, text } = await extractText(pdf, { mergePages: true });

    const clean = (text || "").replace(/\u0000/g, "").trim();
    if (clean.length < 20) {
      return jsonError(
        "No readable text found. Scanned/image-only PDFs are not supported — paste the text instead."
      );
    }

    return Response.json({
      fileName: file.name,
      pages: totalPages,
      chars: clean.length,
      text: clean,
    });
  } catch (e) {
    return jsonError(
      e instanceof Error ? `Could not read PDF: ${e.message}` : "Could not read PDF.",
      400
    );
  }
}
