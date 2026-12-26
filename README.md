# SignFlow AI

An e-signature app built with Next.js and React, with Gemini-powered features that help both the sender and the signer.

Upload a PDF, let AI find every place that needs a signature, send private signing links, and give every signer a plain-English summary, risk flags and a chat that answers questions with links to the exact page. When everyone has signed, the app stamps the signatures into the PDF and adds a certificate of completion with a full audit trail.

## Features

### E-signature core
- **Upload** a PDF by drag and drop, or try the built-in sample contract
- **Field editor**: place signature, initials, name, date and text fields, then drag, resize and delete them. Positions are stored normalized (0–1), so they stay correct at any zoom.
- **Multiple signers with signing order**: each signer gets a private link, and signer 2 can't sign until signer 1 is done
- **Signing experience**: guided "Next field" flow, typed or drawn signatures, reuse of an adopted signature, auto-filled name and date
- **Flattened output**: signatures and values are burned into the PDF with `pdf-lib`, plus an appended certificate page listing signers, timestamps, the audit trail and SHA-256 hashes
- **Email invites** (optional, via [Resend](https://resend.com)): each signer is emailed their private link when it's their turn, and everyone gets the signed copy at the end. Failed emails show in the audit trail, and the copyable links always work.
- **Audit trail**: created, fields detected, sent, emailed, viewed, signed and completed events

### AI features (Gemini API)
| Feature | Where | How it works |
|---|---|---|
| **Auto-detect fields** | Sender editor | pdf.js extracts every text run with coordinates on the server. Gemini reads the labelled text and returns *which* label is a signature, date, name or initials blank and *which party* it belongs to, as JSON that follows a schema, validated again with Zod. The app then computes the box geometry from the label's real coordinates, which is much more reliable than asking a model for pixel positions. Signers are created from the parties it finds. |
| **Summary & key terms** | Sender + signer | The PDF is sent to Gemini directly. It returns a typed summary, parties and key terms. Results are cached on the document, so it runs once per PDF. |
| **Risk flags** | Signer | Clauses worth a second look (auto-renewal, penalties, one-sided liability, waivers), each with severity, explanation, an exact quote and a page number. Each quote is checked against the PDF's text, so the page is right. Click one to jump to that page. |
| **Ask the document** | Signer | A streaming chat that cites its sources. Gemini marks each quote it relies on, the server strips those markers from the text and looks every quote up in the PDF's real text, moving it to the right page or dropping it if it isn't there. Clicking a citation scrolls to that page. |

Every AI response is labelled "AI-generated, not legal advice". Blocked or cut-off responses and API errors are shown in the UI instead of crashing it.

## Tech stack
- **Next.js 15** (App Router, route handlers) · **React 19** · **TypeScript** · **Tailwind CSS 4**
- **pdf.js** for rendering (browser) and text and position extraction (server)
- **pdf-lib** to flatten signatures and generate the certificate
- **Resend** for signing emails
- **@google/genai** (Gemini) with JSON-schema output and streaming
- **Zod** for API input validation and AI output schemas
- **MongoDB + GridFS** for storage when `MONGODB_URI` is set, or a JSON-file store in `data/` for local development

## Getting started

```bash
npm install
```

Get a free Gemini API key at [Google AI Studio](https://aistudio.google.com/apikey), then:

```bash
cp .env.example .env.local   # then paste your key into GEMINI_API_KEY
```

Run the app:

```bash
npm run dev
```

Open http://localhost:3000, click **Try a sample contract**, then **Auto-detect fields**.

The default model is `gemini-flash-latest`, which always points at Google's current Flash model. Set `GEMINI_MODEL` to pin a specific one. If that model is overloaded or its free quota runs out, requests retry once and then use `gemini-flash-lite-latest` (`GEMINI_FALLBACK_MODEL`). The free tier has daily limits; on the free tier Google may use your prompts to improve its products, so don't upload confidential documents.

Everything except the AI features works without a key.

### Email invites (optional)

Add `RESEND_API_KEY` from [Resend](https://resend.com/api-keys) to `.env.local` and restart. When you click **Send**, the first signer is emailed their link; each time someone signs, the next signer is emailed; when everyone has signed, they all get a link to the signed PDF.

Resend's built-in test sender (`onboarding@resend.dev`) only delivers to the email address of your Resend account, so you can try it by giving a signer your own address. To email anyone else, verify a domain in Resend and set `EMAIL_FROM` to an address on it. Without a key, nothing is emailed and the editor shows each signer's link to copy.

## Deploying for free (Vercel + MongoDB Atlas)

Vercel has no persistent disk, so a deployed app needs MongoDB.

1. **MongoDB Atlas.** Create a free M0 cluster at [mongodb.com/atlas](https://www.mongodb.com/cloud/atlas/register). Under **Database Access**, add a user with a password. Under **Network Access**, allow `0.0.0.0/0`, because Vercel's IP addresses change. Then click **Connect → Drivers** and copy the connection string.
2. **Vercel.** Import the GitHub repo at [vercel.com/new](https://vercel.com/new) (Hobby plan). Under **Environment Variables**, add:

   | Variable | Value |
   | --- | --- |
   | `MONGODB_URI` | The Atlas connection string, with your database user's password filled in |
   | `SENDER_PASSWORD` | A long password you choose. You enter it to open the dashboard |
   | `GEMINI_API_KEY` | Your Gemini key |
   | `RESEND_API_KEY` | Your Resend key (optional) |
   | `DEMO_MODE` | `true` for a public demo without a password (optional, see below) |
| `APP_URL` | Your Vercel address, e.g. `https://signflow-ai.vercel.app` (optional: set it after the first deploy) |

3. Deploy. The app creates its collections and indexes the first time it runs.

### Public demo mode

Set `DEMO_MODE=true` to let anyone try the app without a password, for example from a portfolio link:

- Each visitor gets a private workspace tied to their browser (a random id in a cookie) and only sees the documents they uploaded.
- No email is sent for demo documents; visitors copy signer links from the editor.
- Each visitor can make 5 uploads and 25 AI requests a day and keep 15 documents. All visitors together share caps of 100 uploads and 300 AI requests a day, since clearing cookies gives anyone a new workspace.
- With `SENDER_PASSWORD` set too, you sign in at `/login` (the header shows **Owner sign in**) and see every document, without limits. Your own documents still send email.

On Vercel, uploads are limited to 4 MB (Vercel caps request bodies at 4.5 MB). Downloads are streamed, so signed PDFs aren't capped.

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
    ai.ts          All Gemini calls        pdf-text.ts   Server-side text + coordinates
    flatten.ts     Stamp fields + certificate   store.ts  Picks MongoDB or file storage (storage/)
    fields.ts      Field labels, icons, sizes   signature-image.ts  Signature to PNG helpers
    email.ts       Resend emails + templates    notify.ts     Who gets emailed, and when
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
- One shared sender password (`SENDER_PASSWORD`) instead of user accounts. Without it, anyone with the app URL can see the dashboard.
- Emails go out when it's a signer's turn, but there are no reminders or "resend invite" button yet.
- Scanned PDFs have no text layer, so field detection asks you to place fields by hand. Gemini's vision could cover this case.
- Rotated PDF pages aren't handled when flattening.
- Ideas: compare versions in plain English, a template library, real-time presence on the editor, and Playwright end-to-end tests.
