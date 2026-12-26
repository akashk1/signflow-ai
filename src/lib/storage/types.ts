import type { SignDocument, Signer } from "../types";

export type PdfKind = "original" | "signed";

/** A PDF ready to send as a streamed response, so its size never hits a serverless response limit. */
export interface PdfStream {
  stream: ReadableStream<Uint8Array>;
  size: number;
}

/** Everything the app stores. Both backends behave the same, so routes never know which one is in use. */
export interface Storage {
  readonly name: string;
  listDocuments(): Promise<SignDocument[]>;
  getDocument(id: string): Promise<SignDocument | null>;
  findBySignerToken(token: string): Promise<{ doc: SignDocument; signer: Signer } | null>;
  saveDocument(doc: SignDocument): Promise<SignDocument>;
  /** Read, change and write back one document, safely against concurrent changes. Null if it doesn't exist. */
  updateDocument(id: string, mutate: (doc: SignDocument) => void | Promise<void>): Promise<SignDocument | null>;
  writePdf(id: string, kind: PdfKind, bytes: Uint8Array): Promise<void>;
  readPdf(id: string, kind: PdfKind): Promise<Uint8Array>;
  /** Null if that PDF doesn't exist. */
  openPdf(id: string, kind: PdfKind): Promise<PdfStream | null>;
}

const SAFE_ID = /^[A-Za-z0-9_-]+$/;
export function assertSafeId(id: string) {
  if (!SAFE_ID.test(id)) throw new Error("Invalid document id");
}
