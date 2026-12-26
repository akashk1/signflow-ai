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
  /** Newest first. With a workspace, only that demo visitor's documents. */
  listDocuments(filter?: { workspaceId?: string }): Promise<SignDocument[]>;
  getDocument(id: string): Promise<SignDocument | null>;
  findBySignerToken(token: string): Promise<{ doc: SignDocument; signer: Signer } | null>;
  saveDocument(doc: SignDocument): Promise<SignDocument>;
  /** Read, change and write back one document, safely against concurrent changes. Null if it doesn't exist. */
  updateDocument(id: string, mutate: (doc: SignDocument) => void | Promise<void>): Promise<SignDocument | null>;
  writePdf(id: string, kind: PdfKind, bytes: Uint8Array): Promise<void>;
  readPdf(id: string, kind: PdfKind): Promise<Uint8Array>;
  /** Null if that PDF doesn't exist. */
  openPdf(id: string, kind: PdfKind): Promise<PdfStream | null>;
  /**
   * Counts one use of `key` and says whether it's still within `limit`. Each key expires after
   * `ttlSeconds`, so a key with the date in it gives a daily limit.
   */
  takeFromLimit(key: string, limit: number, ttlSeconds: number): Promise<boolean>;
}

const SAFE_ID = /^[A-Za-z0-9_-]+$/;
export function assertSafeId(id: string) {
  if (!SAFE_ID.test(id)) throw new Error("Invalid document id");
}
