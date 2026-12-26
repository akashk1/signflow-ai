import { getVisibleDocument, checkDemoLimit } from "@/lib/viewer";
import { getOrCreateInsights } from "@/lib/insights";
import { describeError } from "@/lib/ai";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await getVisibleDocument((await params).id);
  if (!doc) return fail("Not found", 404);
  const refresh = new URL(req.url).searchParams.get("refresh") === "1";
  // Saved insights cost nothing, so only a new AI run counts toward the demo limit.
  if (refresh || !doc.insights) {
    const limited = await checkDemoLimit("ai", doc.workspaceId);
    if (limited) return fail(limited, 429);
  }
  try {
    return json(await getOrCreateInsights(doc, refresh));
  } catch (err) {
    return fail(describeError(err), 502);
  }
}
