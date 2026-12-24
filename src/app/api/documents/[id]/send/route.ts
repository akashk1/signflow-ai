import { updateDocument } from "@/lib/store";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  let error: string | null = null;
  const doc = await updateDocument((await params).id, (doc) => {
    if (doc.status !== "draft") return void (error = "Already sent.");
    if (!doc.signers.length) return void (error = "Add at least one signer.");
    if (doc.signers.some((s) => !s.name.trim())) return void (error = "Every signer needs a name.");
    const missing = doc.signers.find((s) => !doc.fields.some((f) => f.signerId === s.id && f.type === "signature"));
    if (missing) return void (error = `${missing.name} has no signature field.`);
    doc.status = "sent";
    doc.audit.push({ at: new Date().toISOString(), action: "sent", actor: "Sender", detail: `${doc.signers.length} signer(s)` });
  });
  if (!doc) return fail("Not found", 404);
  if (error) return fail(error, 409);
  return json(doc);
}
