import "server-only";
import { Resend } from "resend";
import type { SignDocument, Signer } from "./types";

/*
 * Signing emails, sent with Resend. Without RESEND_API_KEY nothing is sent and the editor's copyable
 * links are the only way to reach signers, as before.
 *
 * Resend's shared test sender (onboarding@resend.dev) only delivers to the address your Resend account
 * is registered with. To email anyone else, verify a domain in Resend and set EMAIL_FROM to an address on it.
 */
const FROM = process.env.EMAIL_FROM ?? "SignFlow AI <onboarding@resend.dev>";

let client: Resend | null = null;
function resend() {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return null;
  return (client ??= new Resend(key));
}

export const emailEnabled = () => resend() !== null;

/** Links in emails must be absolute. APP_URL wins; otherwise the address the request came in on. */
export const appUrl = (requestUrl: string) => (process.env.APP_URL?.replace(/\/$/, "") ?? new URL(requestUrl).origin);

export type EmailResult = { to: string; ok: true } | { to: string; ok: false; error: string };

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** A plain, table-free layout that renders in every mail client. */
function layout(heading: string, body: string, button: { label: string; href: string }) {
  return `<!doctype html>
<html><body style="margin:0;background:#f1f5f9;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a">
  <div style="max-width:520px;margin:0 auto;padding:32px 16px">
    <p style="margin:0 0 16px;font-weight:700;font-size:16px;color:#4f46e5">SignFlow AI</p>
    <div style="background:#ffffff;border-radius:12px;padding:28px;border:1px solid #e2e8f0">
      <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${heading}</h1>
      <div style="font-size:15px;line-height:1.6;color:#334155">${body}</div>
      <p style="margin:24px 0 8px">
        <a href="${button.href}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 20px;border-radius:8px">${button.label}</a>
      </p>
      <p style="margin:16px 0 0;font-size:12px;color:#64748b;word-break:break-all">Or open this link: ${button.href}</p>
    </div>
    <p style="margin:16px 0 0;font-size:12px;color:#94a3b8">This link is private to you. Don't forward this email.</p>
  </div>
</body></html>`;
}

async function send(
  to: string,
  subject: string,
  html: string,
  text: string,
  idempotencyKey: string,
): Promise<EmailResult> {
  const client = resend();
  if (!client) return { to, ok: false, error: "Email is not configured" };
  try {
    const { error } = await client.emails.send({ from: FROM, to, subject, html, text }, { idempotencyKey });
    return error ? { to, ok: false, error: describe(error.name, error.message) } : { to, ok: true };
  } catch {
    return { to, ok: false, error: "Couldn't reach the email service" };
  }
}

function describe(name: string, message: string) {
  if (name === "invalid_api_key" || name === "missing_api_key" || name === "restricted_api_key") return "The Resend API key was rejected";
  if (name === "validation_error" && /testing emails|own email|verify a domain/i.test(message)) {
    return "Resend's test sender can only email your own Resend address. Verify a domain to email others";
  }
  if (name === "validation_error" && /from/i.test(message)) return "EMAIL_FROM isn't a verified sender";
  if (name.includes("quota") || name === "rate_limit_exceeded") return "The email quota is used up for now";
  return message || "The email couldn't be sent";
}

/** Asks one signer to sign. Safe to call twice for the same signer: Resend drops the duplicate. */
export function sendSigningInvite(doc: SignDocument, signer: Signer, baseUrl: string) {
  const link = `${baseUrl}/sign/${signer.token}`;
  const title = escape(doc.title);
  const others = doc.signers.filter((s) => s.id !== signer.id).map((s) => s.name);
  const alongside = (names: string[]) => (names.length ? ` You're signing alongside ${names.join(", ")}.` : "");
  return send(
    signer.email,
    `Please sign: ${doc.title}`,
    layout(
      `${escape(signer.name)}, you've been asked to sign a document`,
      `<p style="margin:0">Please review and sign <strong>${title}</strong>.${alongside(others.map(escape))}</p>
       <p style="margin:12px 0 0">Before you sign, the page shows a plain-English summary and flags clauses worth a second look. You can also ask questions about the document.</p>`,
      { label: "Review and sign", href: link },
    ),
    `Hi ${signer.name},\n\nPlease review and sign "${doc.title}".${alongside(others)}\n\nOpen your private signing link:\n${link}\n\nSignFlow AI`,
    `invite-${doc.id}-${signer.id}`,
  );
}

/** Tells every signer the document is complete and links them to the signed copy. */
export function sendCompletedCopies(doc: SignDocument, baseUrl: string) {
  return Promise.all(
    doc.signers
      .filter((s) => s.email)
      .map((s) => {
        const link = `${baseUrl}/sign/${s.token}`;
        return send(
          s.email,
          `Completed: ${doc.title}`,
          layout(
            "Everyone has signed",
            `<p style="margin:0"><strong>${escape(doc.title)}</strong> is complete. The signed PDF includes a certificate with every signature, timestamp and the document's fingerprint.</p>`,
            { label: "Download the signed PDF", href: link },
          ),
          `Hi ${s.name},\n\n"${doc.title}" has been signed by everyone.\n\nDownload the signed PDF:\n${link}\n\nSignFlow AI`,
          `completed-${doc.id}-${s.id}`,
        );
      }),
  );
}
