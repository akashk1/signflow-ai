import "server-only";
import { cookies } from "next/headers";
import { getDocument, takeFromLimit } from "./store";
import { SESSION_COOKIE, WORKSPACE_COOKIE, demoMode, isOwner, isWorkspaceId } from "./session";
import type { SignDocument } from "./types";

/** Who is using the sender side. The middleware has already turned away anyone who is neither. */
export type Viewer = { kind: "owner" } | { kind: "visitor"; workspaceId: string };

export async function getViewer(): Promise<Viewer | null> {
  const jar = await cookies();
  if (await isOwner(jar.get(SESSION_COOKIE)?.value)) return { kind: "owner" };
  const workspaceId = jar.get(WORKSPACE_COOKIE)?.value;
  if (demoMode() && isWorkspaceId(workspaceId)) return { kind: "visitor", workspaceId };
  return null;
}

/** The owner sees everything; a demo visitor only what was made in their workspace. */
export const canSee = (doc: SignDocument, viewer: Viewer | null) =>
  !!viewer && (viewer.kind === "owner" || doc.workspaceId === viewer.workspaceId);

/** The document, if this viewer may see it. Someone else's document looks the same as a missing one. */
export async function getVisibleDocument(id: string) {
  const [doc, viewer] = await Promise.all([getDocument(id), getViewer()]);
  return doc && canSee(doc, viewer) ? doc : null;
}

// Daily limits for demo visitors. Each has a per-visitor cap and a cap shared by all visitors, since
// clearing cookies gives anyone a fresh workspace. The owner's own documents have no limits.
export const DEMO_LIMITS = {
  upload: { perVisitor: 5, allVisitors: 100, message: "The demo allows 5 uploads a day. Try again tomorrow." },
  ai: { perVisitor: 25, allVisitors: 300, message: "The demo's AI limit for today has been reached. Try again tomorrow." },
} as const;
export const DEMO_MAX_DOCUMENTS = 15;
const TWO_DAYS = 60 * 60 * 48;

/**
 * Counts one use for a demo workspace. Returns an error message when a limit is reached, or null
 * when it's fine (always null for the owner's documents, which have no workspace).
 */
export async function checkDemoLimit(kind: keyof typeof DEMO_LIMITS, workspaceId: string | undefined) {
  if (!workspaceId) return null;
  const limit = DEMO_LIMITS[kind];
  const day = new Date().toISOString().slice(0, 10);
  if (!(await takeFromLimit(`${kind}:${workspaceId}:${day}`, limit.perVisitor, TWO_DAYS))) return limit.message;
  if (!(await takeFromLimit(`${kind}:all:${day}`, limit.allVisitors, TWO_DAYS))) return limit.message;
  return null;
}
