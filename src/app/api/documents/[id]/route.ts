import { z } from "zod";
import { nanoid } from "nanoid";
import { updateDocument } from "@/lib/store";
import { getVisibleDocument } from "@/lib/viewer";
import { fail, json } from "@/lib/http";
import { FIELD_TYPES, SIGNER_COLORS } from "@/lib/types";

export const runtime = "nodejs";
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const doc = await getVisibleDocument((await params).id);
  return doc ? json(doc) : fail("Not found", 404);
}

const unit = z.number().min(0).max(1);
const PatchSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  signers: z
    .array(z.object({ id: z.string().optional(), name: z.string().max(120), email: z.string().max(200) }))
    .max(10)
    .optional(),
  fields: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(FIELD_TYPES as [string, ...string[]]),
        signerId: z.string(),
        page: z.number().int().min(1),
        x: unit,
        y: unit,
        width: unit,
        height: unit,
        label: z.string().max(120).optional(),
        required: z.boolean(),
        source: z.enum(["manual", "ai"]).optional(),
      }),
    )
    .max(500)
    .optional(),
});

/** Editor saves: title, signer list (order = array order) and field layout. Only while in draft. */
export async function PATCH(req: Request, { params }: Ctx) {
  const parsed = PatchSchema.safeParse(await req.json());
  if (!parsed.success) return fail("Invalid update");
  const body = parsed.data;
  let error: string | null = null;

  const id = (await params).id;
  if (!(await getVisibleDocument(id))) return fail("Not found", 404);
  const doc = await updateDocument(id, (doc) => {
    if (doc.status !== "draft") {
      error = "This document has already been sent.";
      return;
    }
    if (body.title) doc.title = body.title;
    if (body.signers) {
      doc.signers = body.signers.map((s, i) => {
        const existing = doc.signers.find((e) => e.id === s.id);
        return {
          id: existing?.id ?? s.id ?? nanoid(8),
          token: existing?.token ?? nanoid(24),
          name: s.name,
          email: s.email,
          order: i + 1,
          status: "pending" as const,
          color: SIGNER_COLORS[i % SIGNER_COLORS.length],
        };
      });
    }
    if (body.fields) {
      const signerIds = new Set(doc.signers.map((s) => s.id));
      doc.fields = body.fields
        .filter((f) => signerIds.has(f.signerId) && f.page <= doc.pageCount)
        .map((f) => ({ ...f, type: f.type as (typeof FIELD_TYPES)[number] }));
    }
  });
  if (!doc) return fail("Not found", 404);
  if (error) return fail(error, 409);
  return json(doc);
}
