import "server-only";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type { SignDocument } from "./types";

/**
 * A tiny JSON-file store. Good enough for a single-instance demo; swap for Postgres/S3 in production.
 * Writes are serialized through a promise chain so concurrent requests can't clobber each other.
 */
const DATA_DIR = path.join(process.cwd(), "data");
const FILES_DIR = path.join(DATA_DIR, "files");
const DB_PATH = path.join(DATA_DIR, "db.json");

// Next.js can load this module once per route, so the write queue lives on globalThis
// to make every route share it.
const g = globalThis as typeof globalThis & { __signflowQueue?: Promise<unknown> };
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

export async function listDocuments() {
  const docs = await readAll();
  return docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getDocument(id: string) {
  return (await readAll()).find((d) => d.id === id) ?? null;
}

export async function findBySignerToken(token: string) {
  for (const doc of await readAll()) {
    const signer = doc.signers.find((s) => s.token === token);
    if (signer) return { doc, signer };
  }
  return null;
}

export function saveDocument(doc: SignDocument) {
  return serialize(async () => {
    const docs = await readAll();
    const i = docs.findIndex((d) => d.id === doc.id);
    doc.updatedAt = new Date().toISOString();
    if (i === -1) docs.push(doc);
    else docs[i] = doc;
    await writeAll(docs);
    return doc;
  });
}

/** Read-modify-write under the lock. */
export function updateDocument(id: string, mutate: (doc: SignDocument) => void | Promise<void>) {
  return serialize(async () => {
    const docs = await readAll();
    const doc = docs.find((d) => d.id === id);
    if (!doc) return null;
    await mutate(doc);
    doc.updatedAt = new Date().toISOString();
    await writeAll(docs);
    return doc;
  });
}

export async function writePdf(id: string, kind: "original" | "signed", bytes: Uint8Array) {
  await ensureDirs();
  await fs.writeFile(path.join(FILES_DIR, `${id}-${kind}.pdf`), bytes);
}

export async function readPdf(id: string, kind: "original" | "signed") {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("Invalid id");
  return new Uint8Array(await fs.readFile(path.join(FILES_DIR, `${id}-${kind}.pdf`)));
}

export function sha256(bytes: Uint8Array) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}
