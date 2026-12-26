import { getDocument, updateDocument } from "@/lib/store";
import { fail, json } from "@/lib/http";
import { getVisibleDocument } from "@/lib/viewer";
import { appUrl } from "@/lib/email";
import { inviteSignersWhoseTurnItIs, looksLikeEmail } from "@/lib/notify";

export const runtime = "nodejs";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  let error: string | null = null;
  const id = (await params).id;
  if (!(await getVisibleDocument(id))) return fail("Not found", 404);
  const doc = await updateDocument(id, (doc) => {
    if (doc.status !== "draft") return void (error = "Already sent.");
    if (!doc.signers.length) return void (error = "Add at least one signer.");
    if (doc.signers.some((s) => !s.name.trim())) return void (error = "Every signer needs a name.");
    const badEmail = doc.signers.find((s) => s.email.trim() && !looksLikeEmail(s.email.trim()));
    if (badEmail) return void (error = `${badEmail.name}'s email address doesn't look right.`);
    const missing = doc.signers.find((s) => !doc.fields.some((f) => f.signerId === s.id && f.type === "signature"));
    if (missing) return void (error = `${missing.name} has no signature field.`);
    doc.status = "sent";
    doc.audit.push({ at: new Date().toISOString(), action: "sent", actor: "Sender", detail: `${doc.signers.length} signer(s)` });
  });
  if (!doc) return fail("Not found", 404);
  if (error) return fail(error, 409);
  // Email whoever signs first. A failed email doesn't undo sending: it's in the audit trail and the link still works.
  await inviteSignersWhoseTurnItIs(doc.id, appUrl(req.url));
  return json((await getDocument(doc.id)) ?? doc);
}
