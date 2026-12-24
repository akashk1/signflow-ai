import { z } from "zod";
import { findBySignerToken, readPdf, sha256, updateDocument, writePdf } from "@/lib/store";
import { flattenSignedPdf } from "@/lib/flatten";
import { waitingOn } from "@/lib/signing";
import { fail, json, toSignerView } from "@/lib/http";
import { appUrl } from "@/lib/email";
import { emailSignedCopies, inviteSignersWhoseTurnItIs } from "@/lib/notify";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ token: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const found = await findBySignerToken((await params).token);
  if (!found || found.doc.status === "draft") return fail("This signing link is not valid.", 404);
  let { doc } = found;
  const { signer } = found;

  if (signer.status === "pending" && doc.status === "sent") {
    doc =
      (await updateDocument(doc.id, (d) => {
        const s = d.signers.find((x) => x.id === signer.id)!;
        s.status = "viewed";
        d.audit.push({ at: new Date().toISOString(), action: "viewed", actor: s.name });
      })) ?? doc;
  }
  const blocker = waitingOn(doc, signer);
  return json({ ...toSignerView(doc, signer.id), waitingOn: blocker?.name ?? null });
}

const MAX_IMAGE = 400_000; // ~300 KB PNG
const SubmitSchema = z.object({ values: z.record(z.string(), z.string().max(MAX_IMAGE)) });

export async function POST(req: Request, { params }: Ctx) {
  const token = (await params).token;
  const parsed = SubmitSchema.safeParse(await req.json());
  if (!parsed.success) return fail("Invalid submission");
  const { values } = parsed.data;

  const found = await findBySignerToken(token);
  if (!found) return fail("This signing link is not valid.", 404);
  if (found.doc.status !== "sent") return fail("This document is not open for signing.", 409);

  let error: string | null = null;
  let completed = false;
  const doc = await updateDocument(found.doc.id, (d) => {
    const signer = d.signers.find((s) => s.id === found.signer.id)!;
    if (signer.status === "signed") return void (error = "You have already signed.");
    const blocker = waitingOn(d, signer);
    if (blocker) return void (error = `Waiting for ${blocker.name} to sign first.`);

    const mine = d.fields.filter((f) => f.signerId === signer.id);
    // Validate everything before writing anything, so a rejected submission changes nothing.
    for (const f of mine) {
      const v = values[f.id]?.trim();
      const isImage = f.type === "signature" || f.type === "initials";
      if (v && isImage && !v.startsWith("data:image/png;base64,")) return void (error = "Invalid signature image.");
      if (f.required && !v) return void (error = `Please complete the ${f.label ?? f.type} field.`);
    }
    for (const f of mine) f.value = values[f.id]?.trim() || undefined;
    const now = new Date().toISOString();
    signer.status = "signed";
    signer.signedAt = now;
    d.audit.push({ at: now, action: "signed", actor: signer.name, detail: `${mine.length} field(s)` });
    completed = d.signers.every((s) => s.status === "signed");
  });
  if (!doc) return fail("Not found", 404);
  if (error) return fail(error, 409);

  if (completed) {
    const finished = await updateDocument(doc.id, async (d) => {
      d.status = "completed";
      d.audit.push({ at: new Date().toISOString(), action: "completed", actor: "System", detail: "All signers finished" });
      const signed = await flattenSignedPdf(await readPdf(d.id, "original"), d);
      await writePdf(d.id, "signed", signed);
      d.signedHash = sha256(signed);
    });
    await emailSignedCopies(doc.id, appUrl(req.url));
    return json({ ok: true, completed: true, doc: finished && toSignerView(finished, found.signer.id) });
  }
  // It's the next signer's turn now.
  await inviteSignersWhoseTurnItIs(doc.id, appUrl(req.url));
  return json({ ok: true, completed: false });
}
