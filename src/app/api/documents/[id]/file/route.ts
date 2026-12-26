import { openPdf } from "@/lib/store";
import { getVisibleDocument } from "@/lib/viewer";
import { fail } from "@/lib/http";

export const runtime = "nodejs";

/** ?version=signed returns the flattened PDF once every signer is done. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await getVisibleDocument((await params).id);
  if (!doc) return fail("Not found", 404);
  const wantSigned = new URL(req.url).searchParams.get("version") === "signed";
  if (wantSigned && doc.status !== "completed") return fail("Not signed yet", 409);
  const pdf = await openPdf(doc.id, wantSigned ? "signed" : "original");
  if (!pdf) return fail("File missing", 404);
  const name = wantSigned ? `${doc.title} (signed).pdf` : doc.fileName;
  // Streamed, so the response isn't held in memory or capped at Vercel's 4.5 MB body limit.
  return new Response(pdf.stream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(pdf.size),
      "Content-Disposition": `${wantSigned ? "attachment" : "inline"}; filename="${encodeURIComponent(name)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
