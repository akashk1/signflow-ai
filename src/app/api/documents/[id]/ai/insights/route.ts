import { getDocument } from "@/lib/store";
import { getOrCreateInsights } from "@/lib/insights";
import { describeError } from "@/lib/ai";
import { fail, json } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const doc = await getDocument((await params).id);
  if (!doc) return fail("Not found", 404);
  try {
    const refresh = new URL(req.url).searchParams.get("refresh") === "1";
    return json(await getOrCreateInsights(doc, refresh));
  } catch (err) {
    return fail(describeError(err), 502);
  }
}
