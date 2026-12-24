# SignFlow AI

An e-signature app built with Next.js and React, with Claude-powered features that help both the sender and the signer.

Upload a PDF, let AI find every place that needs a signature, send private signing links, and give every signer a plain-English summary, risk flags and a chat that answers questions with links to the exact page. When everyone has signed, the app stamps the signatures into the PDF and adds a certificate of completion with a full audit trail.

## Features

### E-signature core
- **Upload** a PDF by drag and drop, or try the built-in sample contract
- **Field editor**: place signature, initials, name, date and text fields, then drag, resize and delete them. Positions are stored normalized (0–1), so they stay correct at any zoom.
- **Multiple signers with signing order**: each signer gets a private link, and signer 2 can't sign until signer 1 is done
- **Signing experience**: guided "Next field" flow, typed or drawn signatures, reuse of an adopted signature, auto-filled name and date
- **Flattened output**: signatures and values are burned into the PDF with `pdf-lib`, plus an appended certificate page listing signers, timestamps, the audit trail and SHA-256 hashes
- **Audit trail**: created, fields detected, sent, viewed, signed and completed events

### AI features (Claude API)
| Feature | Where | How it works |
|---|---|---|
| **Auto-detect fields** | Sender editor | pdf.js extracts every text run with coordinates on the server. Claude reads the labelled text and returns *which* label is a signature, date, name or initials blank and *which party* it belongs to, as structured output validated with Zod. The app then computes the box geometry from the label's real coordinates, which is much more reliable than asking a model for pixel positions. Signers are created from the parties it finds. |
| **Summary & key terms** | Sender + signer | The PDF is sent as a document block. Claude returns a typed summary, parties and key terms. Results are cached on the document, so it runs once per PDF. |
| **Risk flags** | Signer | Clauses worth a second look (auto-renewal, penalties, one-sided liability, waivers), each with severity, explanation, an exact quote and a page number. Click one to jump to that page. |
| **Ask the document** | Signer | A streaming chat with [citations](https://platform.claude.com/docs/en/build-with-claude/citations) turned on. Each answer cites the passages it used, and clicking a citation scrolls to that page. The PDF block uses prompt caching, so follow-up questions are cheaper. |

Every AI response is labelled "AI-generated, not legal advice". Requests use server-side refusal fallbacks, and errors are shown in the UI instead of crashing it.

## Tech stack
- **Next.js 15** (App Router, route handlers) · **React 19** · **TypeScript** · **Tailwind CSS 4**
- **pdf.js** for rendering (browser) and text and position extraction (server)
- **pdf-lib** to flatten signatures and generate the certificate
- **@anthropic-ai/sdk** with structured outputs (`betaZodOutputFormat`), streaming, citations and prompt caching
- **Zod** for API input validation and AI output schemas
- A small JSON-file store in `data/` (swap for Postgres + S3 in production)

## Getting started

```bash
npm install
```

Set up Claude API credentials, using one of these:

```bash
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
```

```bash
cp .env.example .env.local   # then paste your key into ANTHROPIC_API_KEY
```

Run the app:

```bash
npm run dev
```

Open http://localhost:3000, click **Try a sample contract**, then **Auto-detect fields**.

The default model is `claude-opus-5-6` (set `ANTHROPIC_MODEL` to change it). Claude Opus 5.6 needs an organization with 30-day data retention. Under zero data retention, use `claude-opus-5-5`.

Everything except the AI features works without credentials.

## Project structure

The UI follows **atomic design**: small building blocks are combined into bigger ones, and the logic lives in hooks so components stay small and focused on presentation.

```
src/
  components/
    atoms/        Smallest pieces, no app logic: Button, Badge, Card, TextInput, Alert, Spinner, ColorDot, SectionHeading
    molecules/    A few atoms with one job: SegmentedControl, Modal, RiskCard, CitationButton, ChatBubble,
                  SignerEditRow, SignerStatusRow, AuditTimeline, CopyLinkField, PlacedField, signature pads, ...
    organisms/    Self-contained sections of a page
      PdfViewer/    PdfViewer + PdfPage, with usePdfDocument, useElementWidth, loadPdfJs
      editor/       FieldToolbar, SignersPanel, AiDetectCard, StatusPanel, EditorFieldsLayer
      signing/      SignerFieldsLayer, SigningFooter, AssistantSidebar
      AskPanel, InsightsPanel, SignatureModal, UploadDropzone, SiteHeader
    templates/    Page layouts: DocumentWorkspace (document + sticky side panel)
  hooks/          State and side effects, kept out of components
    useDocumentEditor   load, autosave, place/move fields, AI detect, send, poll
    useSigningSession   load a signing link, prefill, adopt/reuse signatures, finish
    useAskStream        streamed Q&A with citations
    useInsights, useUploadDocument, useDragResize
  app/
    page.tsx                         Dashboard
    documents/[id]/DocumentEditor    Sender page (composes organisms)
    sign/[token]/SignerView          Signer page (composes organisms)
    api/                             Route handlers (documents, signing, AI)
  lib/
    ai.ts          All Claude calls        pdf-text.ts   Server-side text + coordinates
    flatten.ts     Stamp fields + certificate   store.ts  JSON-file storage with serialized writes
    fields.ts      Field labels, icons, sizes   signature-image.ts  Signature to PNG helpers
scripts/
  make-sample.mjs        Generates the sample contract (npm run sample)
  copy-pdf-worker.mjs    Copies pdf.js into public/ on install
```

Each level only imports from levels below it (atoms ← molecules ← organisms ← templates ← pages), and each folder has an `index.ts` barrel.

## Design notes
- **AI decides meaning, code decides geometry.** Field detection asks the model for labels and roles, not coordinates, and ignores any label id it invents.
- **Signer links are the only credential.** A signer's view never includes other signers' tokens. Submissions are checked for order, required fields and image format, and nothing is saved if the check fails.
- **Drafts are editable, sent documents are not.** After sending, the layout is locked so what people sign is what was prepared.

## Limitations and next steps
- No sender accounts: anyone with the app URL can see the dashboard. Add auth (e.g. NextAuth) before deploying.
- Links are shown to copy rather than emailed. Add an email provider (Resend or SES) for invites and reminders.
- Scanned PDFs have no text layer, so field detection asks you to place fields by hand. Claude vision could cover this case.
- Rotated PDF pages aren't handled when flattening.
- Ideas: compare versions in plain English, a template library, real-time presence on the editor, and Playwright end-to-end tests.
