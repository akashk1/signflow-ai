import { findBySignerToken, openPdf } from "@/lib/store";
import { fail } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const found = await findBySignerToken((await params).token);
  if (!found || found.doc.status === "draft") return fail("Not found", 404);
  const { doc } = found;
  const wantSigned = new URL(req.url).searchParams.get("version") === "signed";
  if (wantSigned && doc.status !== "completed") return fail("Not signed yet", 409);
  const pdf = await openPdf(doc.id, wantSigned ? "signed" : "original");
  if (!pdf) return fail("File missing", 404);
  return new Response(pdf.stream, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(pdf.size),
      "Content-Disposition": `${wantSigned ? "attachment" : "inline"}; filename="${encodeURIComponent(doc.title)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
