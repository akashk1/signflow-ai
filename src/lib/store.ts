import "server-only";
import crypto from "crypto";
import type { SignDocument } from "./types";
import { fileStorage } from "./storage/files";
import { mongoStorage } from "./storage/mongo";
import type { PdfKind } from "./storage/types";

/**
 * Where documents and PDFs live. With MONGODB_URI set (as on Vercel), everything goes to MongoDB:
 * records in a collection and PDFs in GridFS. Without it (local development), to files in data/.
 * Routes only use the functions below, so they work the same either way.
 */
const storage = process.env.MONGODB_URI?.trim() ? mongoStorage : fileStorage;

export const storageName = storage.name;

export const listDocuments = (filter?: { workspaceId?: string }) => storage.listDocuments(filter);
export const getDocument = (id: string) => storage.getDocument(id);
export const findBySignerToken = (token: string) => storage.findBySignerToken(token);
export const saveDocument = (doc: SignDocument) => storage.saveDocument(doc);

/** Read-modify-write, safe against concurrent requests. */
export const updateDocument = (id: string, mutate: (doc: SignDocument) => void | Promise<void>) =>
  storage.updateDocument(id, mutate);

export const writePdf = (id: string, kind: PdfKind, bytes: Uint8Array) => storage.writePdf(id, kind, bytes);
export const readPdf = (id: string, kind: PdfKind) => storage.readPdf(id, kind);
/** For downloads: a stream, so large PDFs don't hit the 4.5 MB response limit on Vercel. Null if missing. */
export const openPdf = (id: string, kind: PdfKind) => storage.openPdf(id, kind);

export const takeFromLimit = (key: string, limit: number, ttlSeconds: number) =>
  storage.takeFromLimit(key, limit, ttlSeconds);

export function sha256(bytes: Uint8Array) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}
