import { findBySignerToken, readPdf } from "@/lib/store";
import { fail } from "@/lib/http";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const found = await findBySignerToken((await params).token);
  if (!found || found.doc.status === "draft") return fail("Not found", 404);
  const { doc } = found;
  const wantSigned = new URL(req.url).searchParams.get("version") === "signed";
  if (wantSigned && doc.status !== "completed") return fail("Not signed yet", 409);
  const bytes = await readPdf(doc.id, wantSigned ? "signed" : "original");
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${wantSigned ? "attachment" : "inline"}; filename="${encodeURIComponent(doc.title)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
