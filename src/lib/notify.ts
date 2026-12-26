import "server-only";
import { getDocument, updateDocument } from "./store";
import { emailEnabled, sendCompletedCopies, sendSigningInvite, type EmailResult } from "./email";
import { waitingOn } from "./signing";
import type { SignDocument } from "./types";

/*
 * When emails go out. Signers sign in order, so only the signer whose turn it is gets invited:
 * on send that's the first, and each time someone signs it's the next. Nothing here ever fails a request;
 * a failed email is recorded in the audit trail and the copyable link still works.
 */

/** Signers whose turn it is, with an email, who haven't been invited yet. */
function due(doc: SignDocument) {
  return doc.signers.filter((s) => s.email && s.status !== "signed" && !s.invitedAt && !waitingOn(doc, s));
}

type Sent = { result: EmailResult; label: string; inviteFor?: string };

async function record(id: string, sent: Sent[]) {
  if (!sent.length) return;
  const now = new Date().toISOString();
  await updateDocument(id, (d) => {
    for (const { result, label, inviteFor } of sent) {
      const signer = inviteFor && result.ok ? d.signers.find((s) => s.id === inviteFor) : undefined;
      if (signer) signer.invitedAt = now;
      d.audit.push(
        result.ok
          ? { at: now, action: "emailed", actor: "System", detail: label }
          : { at: now, action: "email_failed", actor: "System", detail: `${label}: ${result.error}` },
      );
    }
  });
}

export async function inviteSignersWhoseTurnItIs(id: string, baseUrl: string) {
  if (!emailEnabled()) return;
  const doc = await getDocument(id);
  // Demo visitors' documents never send email, so nobody can use the app to mail strangers.
  if (!doc || doc.status !== "sent" || doc.workspaceId) return;
  const targets = due(doc);
  const results = await Promise.all(targets.map((s) => sendSigningInvite(doc, s, baseUrl)));
  await record(
    id,
    targets.map((s, i) => ({ result: results[i], label: `Invite to ${s.name} <${s.email}>`, inviteFor: s.id })),
  );
}

export async function emailSignedCopies(id: string, baseUrl: string) {
  if (!emailEnabled()) return;
  const doc = await getDocument(id);
  if (!doc || doc.status !== "completed" || doc.workspaceId) return;
  const results = await sendCompletedCopies(doc, baseUrl);
  await record(
    id,
    results.map((result) => ({ result, label: `Signed copy to ${result.to}` })),
  );
}

/** Loose on purpose: catches typos like a missing "@" or domain, and leaves the rest to the mail server. */
export const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
