import { nanoid } from "nanoid";
import { readPdf, updateDocument } from "@/lib/store";
import { getVisibleDocument, checkDemoLimit } from "@/lib/viewer";
import { extractText } from "@/lib/pdf-text";
import { describeError, detectFields } from "@/lib/ai";
import { fail, json } from "@/lib/http";
import { SIGNER_COLORS, type Field } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Finds signature/date/name blanks with AI, creates missing signers from the parties found, and replaces AI-placed fields. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const existing = await getVisibleDocument(id);
  if (!existing) return fail("Not found", 404);
  if (existing.status !== "draft") return fail("This document has already been sent.", 409);
  const limited = await checkDemoLimit("ai", existing.workspaceId);
  if (limited) return fail(limited, 429);

  const pages = await extractText(await readPdf(id, "original"));
  if (!pages.some((p) => p.items.length)) {
    return fail("This PDF has no selectable text (it may be a scan), so fields can't be detected. Place them by hand.", 422);
  }

  let result;
  try {
    result = await detectFields(pages);
  } catch (err) {
    return fail(describeError(err), 502);
  }

  const doc = await updateDocument(id, (doc) => {
    // One signer per party found; keep the names the sender already typed.
    result.roles.forEach((role, i) => {
      if (!doc.signers[i]) {
        doc.signers.push({
          id: nanoid(8),
          token: nanoid(24),
          name: role,
          email: "",
          order: i + 1,
          status: "pending",
          color: SIGNER_COLORS[i % SIGNER_COLORS.length],
        });
      }
    });
    const detected: Field[] = result.fields.map((f) => ({
      id: nanoid(8),
      type: f.type,
      signerId: doc.signers[f.roleIndex].id,
      page: f.page,
      x: f.x,
      y: f.y,
      width: f.width,
      height: f.height,
      label: f.label,
      required: true,
      source: "ai",
    }));
    doc.fields = [...doc.fields.filter((f) => f.source !== "ai"), ...detected];
    doc.audit.push({
      at: new Date().toISOString(),
      action: "fields_detected",
      actor: "AI",
      detail: `${detected.length} fields for ${result.roles.join(", ")}`,
    });
  });
  return json({ doc, roles: result.roles, count: result.fields.length });
}
