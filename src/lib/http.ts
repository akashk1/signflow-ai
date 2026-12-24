import "server-only";
import { NextResponse } from "next/server";
import type { SignDocument } from "./types";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });

/** What the sender's editor may see (everything). */
export const toSenderView = (doc: SignDocument) => doc;

/** What a signer may see: no other signers' tokens. */
export function toSignerView(doc: SignDocument, signerId: string) {
  return {
    ...doc,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    signers: doc.signers.map(({ token, ...s }) => s),
    currentSignerId: signerId,
  };
}
