import { findBySignerToken } from "@/lib/store";
import { getOrCreateInsights } from "@/lib/insights";
import { describeError } from "@/lib/ai";
import { fail, json } from "@/lib/http";
import { checkDemoLimit } from "@/lib/viewer";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const found = await findBySignerToken((await params).token);
  if (!found || found.doc.status === "draft") return fail("Not found", 404);
  if (!found.doc.insights) {
    const limited = await checkDemoLimit("ai", found.doc.workspaceId);
    if (limited) return fail(limited, 429);
  }
  try {
    return json(await getOrCreateInsights(found.doc));
  } catch (err) {
    return fail(describeError(err), 502);
  }
}
