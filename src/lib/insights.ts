import "server-only";
import { readPdf, updateDocument } from "./store";
import { generateInsights } from "./ai";
import type { SignDocument } from "./types";

/** Insights are cached on the document, so the AI runs once per PDF, not once per viewer. */
export async function getOrCreateInsights(doc: SignDocument, refresh = false) {
  if (doc.insights && !refresh) return doc.insights;
  const insights = await generateInsights(await readPdf(doc.id, "original"));
  await updateDocument(doc.id, (d) => {
    d.insights = insights;
  });
  return insights;
}
