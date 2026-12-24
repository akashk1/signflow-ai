import "server-only";
import type { SignDocument, Signer } from "./types";

/** Signers sign in order: everyone before you must be done. */
export function waitingOn(doc: SignDocument, signer: Signer): Signer | null {
  return doc.signers.filter((s) => s.order < signer.order && s.status !== "signed").sort((a, b) => a.order - b.order)[0] ?? null;
}
