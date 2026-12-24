import { getDocument, readPdf } from "@/lib/store";
import { fail } from "@/lib/http";

export const runtime = "nodejs";

/** ?version=signed returns the flattened PDF once every signer is done. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await getDocument((await params).id);
  if (!doc) return fail("Not found", 404);
  const wantSigned = new URL(req.url).searchParams.get("version") === "signed";
  if (wantSigned && doc.status !== "completed") return fail("Not signed yet", 409);
  const bytes = await readPdf(doc.id, wantSigned ? "signed" : "original");
  const name = wantSigned ? `${doc.title} (signed).pdf` : doc.fileName;
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${wantSigned ? "attachment" : "inline"}; filename="${encodeURIComponent(name)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
