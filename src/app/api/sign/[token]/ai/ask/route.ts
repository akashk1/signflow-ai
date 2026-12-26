import { z } from "zod";
import { findBySignerToken, readPdf } from "@/lib/store";
import { askDocument } from "@/lib/ai";
import { fail } from "@/lib/http";
import { checkDemoLimit } from "@/lib/viewer";

export const runtime = "nodejs";
export const maxDuration = 120;

const AskSchema = z.object({
  question: z.string().trim().min(1).max(1000),
  history: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) }))
    .max(20)
    .default([]),
});

/** Streams newline-delimited JSON events: text deltas and page citations. */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const found = await findBySignerToken((await params).token);
  if (!found || found.doc.status === "draft") return fail("Not found", 404);
  const parsed = AskSchema.safeParse(await req.json());
  if (!parsed.success) return fail("Ask a question (up to 1000 characters).");
  const limited = await checkDemoLimit("ai", found.doc.workspaceId);
  if (limited) return fail(limited, 429);

  const bytes = await readPdf(found.doc.id, "original");
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      for await (const event of askDocument(bytes, parsed.data.history, parsed.data.question)) {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      }
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
}
