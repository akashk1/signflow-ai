import "server-only";
import { createReadStream, promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import { Readable } from "stream";
import type { SignDocument } from "../types";
import { assertSafeId, type PdfKind, type Storage } from "./types";

/**
 * Local storage: document records in data/db.json and PDFs in data/files. Used when MONGODB_URI isn't set.
 * Good for one machine; serverless hosts like Vercel have no lasting disk, so they need the MongoDB backend.
 * Writes are serialized through a promise chain so concurrent requests can't clobber each other.
 */
const DATA_DIR = path.join(process.cwd(), "data");
const FILES_DIR = path.join(DATA_DIR, "files");
const DB_PATH = path.join(DATA_DIR, "db.json");

// Next.js can load this module once per route, so the write queue lives on globalThis
// to make every route share it.
const g = globalThis as typeof globalThis & {
  __signflowQueue?: Promise<unknown>;
  // Usage counters only need to last while the dev server runs, so they stay in memory.
  __signflowCounters?: Map<string, { count: number; expiresAt: number }>;
};
g.__signflowQueue ??= Promise.resolve();

async function ensureDirs() {
  await fs.mkdir(FILES_DIR, { recursive: true });
}

async function readAll(): Promise<SignDocument[]> {
  let raw: string;
  try {
    raw = await fs.readFile(DB_PATH, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
  return raw.trim() ? (JSON.parse(raw) as SignDocument[]) : [];
}

async function writeAll(docs: SignDocument[]) {
  await ensureDirs();
  // A unique temp file per write, then an atomic rename, so readers never see a partial file.
  const tmp = `${DB_PATH}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(docs, null, 2));
  await fs.rename(tmp, DB_PATH);
}

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const run = g.__signflowQueue!.then(task, task);
  g.__signflowQueue = run.catch(() => undefined);
  return run;
}

function pdfPath(id: string, kind: PdfKind) {
  assertSafeId(id);
  return path.join(FILES_DIR, `${id}-${kind}.pdf`);
}

export const fileStorage: Storage = {
  name: "local files (data/)",

  async listDocuments(filter = {}) {
    const docs = (await readAll()).filter((d) => !filter.workspaceId || d.workspaceId === filter.workspaceId);
    return docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async getDocument(id) {
    return (await readAll()).find((d) => d.id === id) ?? null;
  },

  async findBySignerToken(token) {
    for (const doc of await readAll()) {
      const signer = doc.signers.find((s) => s.token === token);
      if (signer) return { doc, signer };
    }
    return null;
  },

  saveDocument(doc) {
    return serialize(async () => {
      const docs = await readAll();
      const i = docs.findIndex((d) => d.id === doc.id);
      doc.updatedAt = new Date().toISOString();
      if (i === -1) docs.push(doc);
      else docs[i] = doc;
      await writeAll(docs);
      return doc;
    });
  },

  updateDocument(id, mutate) {
    return serialize(async () => {
      const docs = await readAll();
      const doc = docs.find((d) => d.id === id);
      if (!doc) return null;
      await mutate(doc);
      doc.updatedAt = new Date().toISOString();
      await writeAll(docs);
      return doc;
    });
  },

  async writePdf(id, kind, bytes) {
    const file = pdfPath(id, kind);
    await ensureDirs();
    await fs.writeFile(file, bytes);
  },

  async readPdf(id, kind) {
    return new Uint8Array(await fs.readFile(pdfPath(id, kind)));
  },

  async openPdf(id, kind) {
    const file = pdfPath(id, kind);
    try {
      const { size } = await fs.stat(file);
      return { size, stream: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array> };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw err;
    }
  },

  async takeFromLimit(key, limit, ttlSeconds) {
    const counters = (g.__signflowCounters ??= new Map());
    const now = Date.now();
    let entry = counters.get(key);
    if (!entry || entry.expiresAt <= now) counters.set(key, (entry = { count: 0, expiresAt: now + ttlSeconds * 1000 }));
    entry.count += 1;
    return entry.count <= limit;
  },
};
