import "server-only";
import { ApiError, FinishReason, GoogleGenAI, type Content, type GenerateContentResponse } from "@google/genai";
import { z } from "zod";
import type { DocumentInsights, FieldType } from "./types";
import { extractText, type PageText } from "./pdf-text";

// The `-latest` aliases always point at Google's current models. Set GEMINI_MODEL to pin one.
export const MODEL = process.env.GEMINI_MODEL ?? "gemini-flash-latest";
// Used when the main model is overloaded or out of free quota.
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL ?? "gemini-flash-lite-latest";
const MODELS = [...new Set([MODEL, FALLBACK_MODEL])];

export class AIError extends Error {}

const NOT_CONFIGURED = "AI is not configured: add GEMINI_API_KEY to .env.local and restart.";

let client: GoogleGenAI | null = null;
function gemini() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new AIError(NOT_CONFIGURED);
  return (client ??= new GoogleGenAI({ apiKey }));
}

const pdfPart = (bytes: Uint8Array) => ({
  inlineData: { mimeType: "application/pdf", data: Buffer.from(bytes).toString("base64") },
});

/** Gemini takes a subset of JSON Schema; zod adds a `$schema` key it doesn't accept. */
function jsonSchema(schema: z.ZodType) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { $schema, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

const DECLINED = new Set<string>([FinishReason.SAFETY, FinishReason.PROHIBITED_CONTENT, FinishReason.BLOCKLIST, FinishReason.SPII]);

function assertUsable(response: GenerateContentResponse) {
  if (response.promptFeedback?.blockReason) throw new AIError("The AI declined to process this document.");
  const reason = response.candidates?.[0]?.finishReason;
  if (reason && DECLINED.has(reason)) throw new AIError("The AI declined to process this document.");
  if (reason === FinishReason.MAX_TOKENS) throw new AIError("The AI response was cut off. Try a shorter document.");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isOverloaded = (err: unknown) => err instanceof ApiError && (err.status === 503 || err.status === 500);
const isOutOfQuota = (err: unknown) => err instanceof ApiError && err.status === 429;

/**
 * Runs a request on the main model, retrying briefly if Google reports it overloaded,
 * then on the fallback model. Any other error is thrown straight away.
 */
async function withFallback<T>(run: (model: string) => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await run(model);
      } catch (err) {
        lastError = err;
        if (isOutOfQuota(err)) break; // each model has its own quota, so try the next one
        if (!isOverloaded(err)) throw err;
        if (attempt === 0) await sleep(1500);
      }
    }
  }
  throw lastError;
}

/** Asks for JSON that matches `schema`, then validates it, since the model can still return something off. */
async function generateJson<S extends z.ZodType>(schema: S, request: { system: string; contents: Content[] }): Promise<z.infer<S>> {
  const response = await withFallback((model) =>
    gemini().models.generateContent({
      model,
      contents: request.contents,
      config: {
        systemInstruction: request.system,
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchema(schema),
        maxOutputTokens: 16000,
      },
    }),
  );
  assertUsable(response);
  let data: unknown;
  try {
    data = JSON.parse(response.text ?? "");
  } catch {
    throw new AIError("The AI returned an unreadable answer. Try again.");
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) throw new AIError("The AI returned an incomplete answer. Try again.");
  return parsed.data;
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

  const parsed = await generateJson(DetectionSchema, {
    system:
      "You prepare documents for e-signature. You receive every text item of a PDF with its id and top-left position in points. " +
      "Find the places where a party must sign, initial, print their name, write a date or fill in a blank, and say which party each belongs to. " +
      "Use the section headings near each label (e.g. 'CLIENT:', 'Tenant', 'Buyer') to decide the party. " +
      "Only return labels that clearly mark a blank to fill in; do not invent fields for ordinary body text.",
    contents: [{ role: "user", parts: [{ text: listing }] }],
  });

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
  const insights = await generateJson(InsightsSchema, {
    system:
      "You help people understand a document before they sign it. Be accurate, neutral and concise. " +
      "Write for a non-lawyer. Flag only real risks found in the text, ordered from most to least serious.",
    contents: [
      {
        role: "user",
        parts: [pdfPart(bytes), { text: "Summarize this document and flag the clauses the signer should look at." }],
      },
    ],
  });
  // Read after the AI call, not alongside it: running pdf.js in parallel stalls the Gemini request under Next.js.
  const pages = await pageIndex(bytes);
  // Each risk's page is checked against the PDF's real text, the same way chat citations are.
  const risks = insights.risks.map((r) => ({ ...r, page: locateQuote(pages, r.quote, r.page) ?? r.page }));
  return { ...insights, risks, generatedAt: new Date().toISOString() };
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

/*
 * Gemini has no citations feature for your own documents, so the model is asked to mark its sources inline
 * as [[p3: "exact words"]]. Those markers are cut out of the streamed text, and each quote is looked up in
 * the PDF's real text: a quote found on another page is moved there, and one found nowhere is dropped.
 */
const MARKER = /^\[\[\s*p(?:age)?\.?\s*(\d+)\s*[:|,-]\s*["“”']?([\s\S]*?)["“”']?\s*\]\]$/i;
const MAX_MARKER = 400;

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^a-z0-9$%]+/g, " ")
    .trim();

async function pageIndex(bytes: Uint8Array) {
  const pages = await extractText(bytes);
  return pages.map((p) => ({ page: p.page, text: normalize(p.items.map((i) => i.str).join(" ")) }));
}

function locateQuote(pages: { page: number; text: string }[], quote: string, claimedPage: number): number | null {
  const q = normalize(quote.replace(/\.{3}|…/g, " "));
  if (q.length < 4) return null;
  // Long quotes are often trimmed or reworded at the end, so their start is enough.
  const probe = q.length > 60 ? q.slice(0, 60) : q;
  const claimed = pages.find((p) => p.page === claimedPage);
  if (claimed?.text.includes(probe)) return claimedPage;
  return pages.find((p) => p.text.includes(probe))?.page ?? null;
}

export async function* askDocument(bytes: Uint8Array, history: ChatTurn[], question: string): AsyncGenerator<AskEvent> {
  // The document goes in the first user turn; Gemini caches repeated prompt prefixes automatically.
  const turns = [...history, { role: "user" as const, content: question }];
  const contents: Content[] = turns.map((t, i) => ({
    role: t.role === "assistant" ? "model" : "user",
    parts: i === 0 ? [pdfPart(bytes), { text: t.content }] : [{ text: t.content }],
  }));

  try {
    const startStream = (model: string) =>
      gemini().models.generateContentStream({
        model,
        contents,
        config: {
          maxOutputTokens: 4000,
          systemInstruction:
            "You answer questions about the attached document for the person who has been asked to sign it. " +
            "Answer in plain English in at most a short paragraph or a few bullets, grounded in the document. " +
            'After each statement that relies on the document, cite it as [[p<page>: "<short exact quote>"]], ' +
            'for example [[p2: "Invoices not paid within 15 days"]]. Quote the words exactly as written, at most 15 words, ' +
            "and use the 1-based page number of the PDF. " +
            "If the document does not say, say so and cite nothing. " +
            "The app already labels answers as AI-generated and not legal advice, so don't add disclaimers; " +
            "only when a question needs a legal judgment, suggest talking to a lawyer.",
        },
      });

    // Not in parallel with the AI call: running pdf.js alongside it stalls the Gemini request under Next.js.
    const pages = await pageIndex(bytes);
    // An overloaded model fails on the first chunk, so the fallback covers waiting for it.
    const { first, rest } = await withFallback(async (model) => {
      const it = (await startStream(model))[Symbol.asyncIterator]();
      return { first: await it.next(), rest: it };
    });
    async function* chunks() {
      if (first.done) return;
      yield first.value;
      for (let r = await rest.next(); !r.done; r = await rest.next()) yield r.value;
    }

    const seen = new Set<string>();
    let buffer = "";
    let answered = false;
    let last: GenerateContentResponse | undefined;

    for await (const chunk of chunks()) {
      last = chunk;
      buffer += chunk.text ?? "";
      while (buffer) {
        const start = buffer.indexOf("[[");
        if (start === -1) {
          // Hold back a trailing "[" (a marker split across chunks may start there) and trailing spaces
          // (dropped if a marker follows, so "month [[...]]." reads "month.").
          const keep = buffer.length - buffer.replace(/\[$/, "").trimEnd().length;
          if (buffer.length > keep) {
            answered = true;
            yield { type: "text", text: buffer.slice(0, buffer.length - keep) };
          }
          buffer = buffer.slice(buffer.length - keep);
          break;
        }
        const before = buffer.slice(0, start).trimEnd();
        if (before) {
          answered = true;
          yield { type: "text", text: before };
        }
        buffer = buffer.slice(start);
        const end = buffer.indexOf("]]");
        if (end === -1) {
          if (buffer.length <= MAX_MARKER) break; // wait for the rest of the marker
          // Too long to be a marker: show it as written.
          yield { type: "text", text: buffer.slice(0, 2) };
          buffer = buffer.slice(2);
          continue;
        }
        const raw = buffer.slice(0, end + 2);
        buffer = buffer.slice(end + 2);
        const m = raw.match(MARKER);
        if (!m) continue; // a malformed marker is dropped rather than shown
        const quote = m[2].trim();
        const page = locateQuote(pages, quote, Number(m[1]));
        if (page !== null && !seen.has(quote)) {
          seen.add(quote);
          yield { type: "citation", page, quote };
        }
      }
    }
    if (buffer.trim()) {
      answered = true;
      yield { type: "text", text: buffer };
    }

    const reason = last?.candidates?.[0]?.finishReason;
    if (last?.promptFeedback?.blockReason || (reason && DECLINED.has(reason))) {
      yield { type: "error", message: "The AI declined to answer that question." };
    } else if (!answered) {
      yield { type: "error", message: "The AI didn't return an answer. Try asking again." };
    }
  } catch (err) {
    yield { type: "error", message: describeError(err) };
  }
  yield { type: "done" };
}

export function describeError(err: unknown): string {
  if (err instanceof AIError) return err.message;
  if (err instanceof ApiError) {
    if (err.status === 400 && /api key/i.test(err.message)) return "The Gemini API key isn't valid. Check GEMINI_API_KEY in .env.local.";
    if (err.status === 401 || err.status === 403) return "The Gemini API key was rejected. Check GEMINI_API_KEY in .env.local.";
    if (err.status === 404) return `The model "${MODEL}" isn't available. Check GEMINI_MODEL.`;
    if (err.status === 413 || (err.status === 400 && /size|too large|exceeds/i.test(err.message))) {
      return "This PDF is too large for the AI. Try a smaller file.";
    }
    if (err.status === 429) return "The AI is busy or the free quota is used up. Try again in a minute.";
    return `AI request failed (${err.status}).`;
  }
  if (err instanceof Error && /fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT/i.test(err.message)) {
    return "Couldn't reach the Gemini API. Check your internet connection.";
  }
  return "Something went wrong talking to the AI.";
}
