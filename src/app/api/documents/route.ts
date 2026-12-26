import { nanoid } from "nanoid";
import { listDocuments, saveDocument, sha256, writePdf } from "@/lib/store";
import { countPages } from "@/lib/pdf-text";
import { fail, json } from "@/lib/http";
import { DEMO_MAX_DOCUMENTS, getViewer, checkDemoLimit } from "@/lib/viewer";
import type { SignDocument } from "@/lib/types";

export const runtime = "nodejs";
// Vercel rejects request bodies over 4.5 MB, so uploads stop at 4 MB.
const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  const viewer = await getViewer();
  if (!viewer) return fail("Sign in to continue.", 401);
  return json(await listDocuments(viewer.kind === "visitor" ? { workspaceId: viewer.workspaceId } : undefined));
}

export async function POST(req: Request) {
  const viewer = await getViewer();
  if (!viewer) return fail("Sign in to continue.", 401);
  const workspaceId = viewer.kind === "visitor" ? viewer.workspaceId : undefined;
  if (workspaceId && (await listDocuments({ workspaceId })).length >= DEMO_MAX_DOCUMENTS) {
    return fail(`The demo keeps up to ${DEMO_MAX_DOCUMENTS} documents per visitor.`, 429);
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Attach a PDF file.");
  if (file.size > MAX_BYTES) return fail("PDF must be 4 MB or smaller.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return fail("That file is not a PDF.");

  let pageCount: number;
  try {
    pageCount = await countPages(bytes);
  } catch {
    return fail("Could not read this PDF. It may be encrypted or damaged.");
  }
  // Counted only for files that would actually be saved.
  const limited = await checkDemoLimit("upload", workspaceId);
  if (limited) return fail(limited, 429);

  const id = nanoid(12);
  const now = new Date().toISOString();
  await writePdf(id, "original", bytes);
  const doc: SignDocument = {
    id,
    title: file.name.replace(/\.pdf$/i, ""),
    fileName: file.name,
    pageCount,
    status: "draft",
    createdAt: now,
    updatedAt: now,
    originalHash: sha256(bytes),
    signers: [],
    fields: [],
    audit: [{ at: now, action: "created", actor: "Sender", detail: file.name }],
    ...(workspaceId && { workspaceId }),
  };
  await saveDocument(doc);
  return json(doc, 201);
}
