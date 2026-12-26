import "server-only";
import { Readable } from "stream";
import { GridFSBucket, MongoClient, type Collection, type Db } from "mongodb";
import type { SignDocument } from "../types";
import { assertSafeId, type PdfKind, type Storage } from "./types";

/**
 * MongoDB storage, used when MONGODB_URI is set: document records in the `documents` collection and
 * PDFs in GridFS (`pdfs.files` holds each file's details, `pdfs.chunks` its bytes in 255 KB pieces).
 * Works on serverless hosts, because nothing is kept on the server's disk.
 */

/** How a document is stored: the shared shape plus a revision number for optimistic locking. */
type DocumentRecord = SignDocument & { rev: number };

// Never send Mongo's _id or the internal revision to the app.
const PUBLIC = { projection: { _id: 0, rev: 0 } } as const;
const MAX_RETRIES = 5;

// Serverless functions reuse one instance for many requests, so the connection is kept on globalThis
// and shared, rather than opened per request.
const g = globalThis as typeof globalThis & { __signflowMongo?: Promise<Db> };

interface CounterRecord {
  _id: string;
  count: number;
  expiresAt: Date;
}

function connect(): Promise<Db> {
  g.__signflowMongo ??= (async () => {
    const client = new MongoClient(process.env.MONGODB_URI!, {
      appName: "signflow",
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 10_000,
    });
    await client.connect();
    const db = client.db(process.env.MONGODB_DB ?? "signflow");
    await ensureIndexes(db);
    return db;
  })().catch((err) => {
    g.__signflowMongo = undefined; // let the next request try again
    throw err;
  });
  return g.__signflowMongo;
}

async function ensureIndexes(db: Db) {
  await db.collection("documents").createIndexes([
    { key: { id: 1 }, name: "id_unique", unique: true },
    { key: { createdAt: -1 }, name: "createdAt_desc" },
    // Signing links look documents up by token. Documents with no signers yet are left out of the index.
    {
      key: { "signers.token": 1 },
      name: "signer_token_unique",
      unique: true,
      partialFilterExpression: { "signers.token": { $exists: true } },
    },
    { key: { workspaceId: 1, createdAt: -1 }, name: "workspace_createdAt", sparse: true },
  ]);
  // Mongo deletes usage counters by itself once they expire.
  await db.collection("counters").createIndex({ expiresAt: 1 }, { name: "expires", expireAfterSeconds: 0 });
}

const documents = async (): Promise<Collection<DocumentRecord>> => (await connect()).collection<DocumentRecord>("documents");
const pdfs = async () => new GridFSBucket(await connect(), { bucketName: "pdfs" });

function fileName(id: string, kind: PdfKind) {
  assertSafeId(id);
  return `documents/${id}/${kind}.pdf`;
}

/** The newest stored copy of a PDF, if any. */
async function findPdf(id: string, kind: PdfKind) {
  const bucket = await pdfs();
  const [file] = await bucket.find({ filename: fileName(id, kind) }).sort({ uploadDate: -1 }).limit(1).toArray();
  return file ? { bucket, file } : null;
}

export const mongoStorage: Storage = {
  name: "MongoDB + GridFS",

  async listDocuments(filter = {}) {
    const query = filter.workspaceId ? { workspaceId: filter.workspaceId } : {};
    return (await (await documents()).find(query, PUBLIC).sort({ createdAt: -1 }).limit(200).toArray()) as SignDocument[];
  },

  async getDocument(id) {
    return (await (await documents()).findOne({ id }, PUBLIC)) as SignDocument | null;
  },

  async findBySignerToken(token) {
    const doc = (await (await documents()).findOne({ "signers.token": token }, PUBLIC)) as SignDocument | null;
    const signer = doc?.signers.find((s) => s.token === token);
    return doc && signer ? { doc, signer } : null;
  },

  async saveDocument(doc) {
    doc.updatedAt = new Date().toISOString();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { rev, ...fields } = doc as DocumentRecord;
    await (await documents()).updateOne({ id: doc.id }, { $set: fields, $inc: { rev: 1 } }, { upsert: true });
    return doc;
  },

  /**
   * Writes back only if nobody else wrote in between (compared by `rev`); on a clash, `mutate` runs again
   * on the fresh copy. If `mutate` changes nothing (for example it rejected the change), nothing is written.
   */
  async updateDocument(id, mutate) {
    const col = await documents();
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      const current = await col.findOne({ id }, { projection: { _id: 0 } });
      if (!current) return null;
      const { rev, ...doc } = current;
      const before = JSON.stringify(doc);
      await mutate(doc);
      if (JSON.stringify(doc) === before) return doc;
      doc.updatedAt = new Date().toISOString();
      const result = await col.replaceOne({ id, rev }, { ...doc, rev: rev + 1 });
      if (result.matchedCount === 1) return doc;
    }
    throw new Error(`Document ${id} kept changing while being updated.`);
  },

  /** Uploads a new copy, then removes older copies with the same name, so each kind has one file. */
  async writePdf(id, kind, bytes) {
    const bucket = await pdfs();
    const filename = fileName(id, kind);
    const upload = bucket.openUploadStream(filename, { metadata: { documentId: id, kind, contentType: "application/pdf" } });
    await new Promise<void>((resolve, reject) => {
      upload.once("finish", () => resolve());
      upload.once("error", reject);
      upload.end(Buffer.from(bytes));
    });
    const older = await bucket.find({ filename, _id: { $ne: upload.id } }).toArray();
    await Promise.all(older.map((f) => bucket.delete(f._id)));
  },

  async readPdf(id, kind) {
    const found = await findPdf(id, kind);
    if (!found) throw new Error(`Missing PDF ${fileName(id, kind)}`);
    const chunks: Buffer[] = [];
    for await (const chunk of found.bucket.openDownloadStream(found.file._id)) chunks.push(chunk as Buffer);
    return new Uint8Array(Buffer.concat(chunks));
  },

  async openPdf(id, kind) {
    const found = await findPdf(id, kind);
    if (!found) return null;
    const stream = Readable.toWeb(found.bucket.openDownloadStream(found.file._id)) as ReadableStream<Uint8Array>;
    return { stream, size: found.file.length };
  },

  async takeFromLimit(key, limit, ttlSeconds) {
    const counters = (await connect()).collection<CounterRecord>("counters");
    const record = await counters.findOneAndUpdate(
      { _id: key },
      { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + ttlSeconds * 1000) } },
      { upsert: true, returnDocument: "after" },
    );
    return (record?.count ?? 1) <= limit;
  },
};
