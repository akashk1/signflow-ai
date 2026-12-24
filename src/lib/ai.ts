import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { DocumentInsights, FieldType } from "./types";
import type { PageText } from "./pdf-text";

// The SDK reads ANTHROPIC_API_KEY (or an `ant auth login` profile) from the environment.
const client = new Anthropic();
export const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-opus-5-6";

// Re-run a request on another model if it is declined by a safety classifier.
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

export class AIError extends Error {}

function pdfBlock(bytes: Uint8Array, citations = false): Anthropic.Beta.BetaRequestDocumentBlock {
  return {
    type: "document",
    source: { type: "base64", media_type: "application/pdf", data: Buffer.from(bytes).toString("base64") },
    title: "Document to sign",
    ...(citations ? { citations: { enabled: true } } : {}),
    // The same PDF is sent with every question, so cache it.
    cache_control: { type: "ephemeral" },
  };
}

function assertUsable(stopReason: string | null) {
  if (stopReason === "refusal") throw new AIError("The AI declined to process this document.");
  if (stopReason === "max_tokens") throw new AIError("The AI response was cut off. Try a shorter document.");
}

/* ------------------------------------------------------------------ */
/* 1. Field detection                                                  */
/* ------------------------------------------------------------------ */

const DetectionSchema = z.object({
  roles: z.array(z.string()).describe("Distinct signing parties in signing order, e.g. ['Client', 'Contractor']"),
  fields: z.array(
    z.object({
      itemId: z.string().describe("id of the label text item the field belongs to, e.g. 'p2-31'"),
      type: z.enum(["signature", "initials", "name", "date", "text"]),
      roleIndex: z.number().int().describe("Index into roles of the party who fills this field"),
      placement: z.enum(["right", "above"]).describe("'right' if the blank follows the label on the same line, 'above' if the label sits under a signature line"),
      label: z.string(),
    }),
  ),
});

export interface DetectedField {
  type: FieldType;
  roleIndex: number;
  label: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

const SIZE: Record<FieldType, { w: number; h: number }> = {
  signature: { w: 190, h: 34 },
  initials: { w: 64, h: 28 },
  name: { w: 190, h: 20 },
  date: { w: 120, h: 20 },
  text: { w: 190, h: 20 },
};

/**
 * The model only decides *what* each field is and *which label* it hangs off.
 * Geometry is computed here from the label's real coordinates, which is far more
 * reliable than asking a model for pixel positions.
 */
export async function detectFields(pages: PageText[]): Promise<{ roles: string[]; fields: DetectedField[] }> {
  const listing = pages
    .map(
      (p) =>
        `## Page ${p.page} (${Math.round(p.width)}x${Math.round(p.height)} pt)\n` +
        p.items.map((i) => `${i.id} @(${Math.round(i.x)},${Math.round(i.y)}) "${i.str}"`).join("\n"),
    )
    .join("\n\n");

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    ...FALLBACK,
    output_config: { effort: "medium", format: betaZodOutputFormat(DetectionSchema) },
    system:
      "You prepare documents for e-signature. You receive every text item of a PDF with its id and top-left position in points. " +
      "Find the places where a party must sign, initial, print their name, write a date or fill in a blank, and say which party each belongs to. " +
      "Use the section headings near each label (e.g. 'CLIENT:', 'Tenant', 'Buyer') to decide the party. " +
      "Only return labels that clearly mark a blank to fill in; do not invent fields for ordinary body text.",
    messages: [{ role: "user", content: listing }],
  });
  assertUsable(response.stop_reason);
  const parsed = response.parsed_output;
  if (!parsed) throw new AIError("The AI did not return any fields.");

  const items = new Map(pages.flatMap((p) => p.items.map((i) => [i.id, i] as const)));
  const sizes = new Map(pages.map((p) => [p.page, p] as const));
  const fields: DetectedField[] = [];
  for (const f of parsed.fields) {
    const item = items.get(f.itemId);
    const page = item && sizes.get(item.page);
    if (!item || !page) continue; // ignore hallucinated ids
    const { w, h } = SIZE[f.type];
    const x = f.placement === "right" ? item.x + item.width + 8 : item.x;
    const y = f.placement === "right" ? item.y + item.height - h + 2 : item.y - h - 4;
    fields.push({
      type: f.type,
      roleIndex: Math.max(0, Math.min(f.roleIndex, parsed.roles.length - 1)),
      label: f.label,
      page: item.page,
      x: clamp(x / page.width),
      y: clamp(y / page.height),
      width: Math.min(w / page.width, 1 - clamp(x / page.width)),
      height: h / page.height,
    });
  }
  return { roles: parsed.roles.length ? parsed.roles : ["Signer 1"], fields };
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/* ------------------------------------------------------------------ */
/* 2. Summary + risk flags                                             */
/* ------------------------------------------------------------------ */

const InsightsSchema = z.object({
  documentType: z.string().describe("e.g. 'Freelance services agreement'"),
  summary: z.string().describe("3-5 sentences in plain English: what the signer is agreeing to"),
  parties: z.array(z.string()),
  keyPoints: z
    .array(z.object({ label: z.string(), value: z.string() }))
    .describe("Key terms such as fees, due dates, term length, notice periods"),
  risks: z
    .array(
      z.object({
        title: z.string(),
        severity: z.enum(["low", "medium", "high"]),
        explanation: z.string().describe("Why this matters to the signer, one or two sentences"),
        quote: z.string().describe("Short exact quote from the document"),
        page: z.number().int().describe("1-based page number of the quote"),
      }),
    )
    .describe("Clauses a careful reader would want to notice: auto-renewal, penalties, one-sided terms, waivers, unusual obligations"),
});

export async function generateInsights(bytes: Uint8Array): Promise<DocumentInsights> {
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    ...FALLBACK,
    output_config: { effort: "medium", format: betaZodOutputFormat(InsightsSchema) },
    system:
      "You help people understand a document before they sign it. Be accurate, neutral and concise. " +
      "Write for a non-lawyer. Flag only real risks found in the text, ordered from most to least serious.",
    messages: [
      {
        role: "user",
        content: [pdfBlock(bytes), { type: "text", text: "Summarize this document and flag the clauses the signer should look at." }],
      },
    ],
  });
  assertUsable(response.stop_reason);
  if (!response.parsed_output) throw new AIError("The AI did not return a summary.");
  return { ...response.parsed_output, generatedAt: new Date().toISOString() };
}

/* ------------------------------------------------------------------ */
/* 3. Ask the document (streamed, with page citations)                 */
/* ------------------------------------------------------------------ */

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type AskEvent =
  | { type: "text"; text: string }
  | { type: "citation"; page: number; quote: string }
  | { type: "error"; message: string }
  | { type: "done" };

export async function* askDocument(bytes: Uint8Array, history: ChatTurn[], question: string): AsyncGenerator<AskEvent> {
  // The document goes in the first user turn so it stays in the cached prefix.
  const messages: Anthropic.Beta.BetaMessageParam[] = [];
  const turns = [...history, { role: "user" as const, content: question }];
  turns.forEach((t, i) => {
    if (i === 0) {
      messages.push({ role: "user", content: [pdfBlock(bytes, true), { type: "text", text: t.content }] });
    } else {
      messages.push({ role: t.role, content: t.content });
    }
  });

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 4000,
    ...FALLBACK,
    output_config: { effort: "low" },
    system:
      "You answer questions about the attached document for the person who has been asked to sign it. " +
      "Answer in plain English in at most a short paragraph or a few bullets, grounded in the document, and cite the passages you rely on. " +
      "If the document does not say, say so. You are not a lawyer; for legal decisions suggest they consult one.",
    messages,
  });

  try {
    for await (const event of stream) {
      if (event.type !== "content_block_delta") continue;
      if (event.delta.type === "text_delta") {
        yield { type: "text", text: event.delta.text };
      } else if (event.delta.type === "citations_delta" && event.delta.citation.type === "page_location") {
        yield { type: "citation", page: event.delta.citation.start_page_number, quote: event.delta.citation.cited_text };
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") yield { type: "error", message: "The AI declined to answer that question." };
  } catch (err) {
    yield { type: "error", message: describeError(err) };
  }
  yield { type: "done" };
}

export function describeError(err: unknown): string {
  if (err instanceof AIError) return err.message;
  if (err instanceof Anthropic.AuthenticationError) return "AI is not configured: set ANTHROPIC_API_KEY or run `ant auth login`.";
  if (err instanceof Anthropic.RateLimitError) return "The AI is busy right now. Try again in a moment.";
  if (err instanceof Anthropic.APIError) return `AI request failed (${err.status ?? "network"}).`;
  if (err instanceof Error && /credential|api key|apiKey/i.test(err.message)) {
    return "AI is not configured: set ANTHROPIC_API_KEY or run `ant auth login`.";
  }
  return "Something went wrong talking to the AI.";
}
