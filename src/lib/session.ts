/**
 * Who may use the sender side (dashboard, editor and their APIs). Signer links (/sign/*) are always
 * open, since the token in the link is the signer's key.
 *
 * - The owner: signed in with SENDER_PASSWORD, or anyone when there's no password and no demo.
 * - Demo visitors (DEMO_MODE=true): no login. Each browser gets a random workspace id in a cookie
 *   and only sees the documents made in that workspace.
 *
 * Uses Web Crypto only, so it runs in middleware (Edge) as well as in Node routes.
 */
export const SESSION_COOKIE = "signflow_sender";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
export const WORKSPACE_COOKIE = "signflow_workspace";
export const WORKSPACE_MAX_AGE = 60 * 60 * 24 * 365;

export const demoMode = () => process.env.DEMO_MODE?.trim().toLowerCase() === "true";
export const isWorkspaceId = (v: string | undefined): v is string => !!v && /^[0-9a-f-]{36}$/.test(v);

export const senderPassword = () => process.env.SENDER_PASSWORD?.trim() || "";
export const passwordRequired = () => senderPassword() !== "";

const encoder = new TextEncoder();

async function hmacHex(key: string, message: string) {
  const cryptoKey = await crypto.subtle.importKey("raw", encoder.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(message)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compares without exiting early, so timing doesn't reveal how much matched. */
export function safeEqual(a: string, b: string) {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/** The cookie value. Derived from the password, so changing the password signs everyone out. */
export const sessionValue = () => hmacHex(senderPassword(), "signflow-sender-v1");

/** Whether this session cookie belongs to the owner. */
export async function isOwner(cookieValue: string | undefined) {
  if (!passwordRequired()) return !demoMode();
  return !!cookieValue && safeEqual(cookieValue, await sessionValue());
}

/** Only same-site paths, so the login form can't be used to bounce people to another site. */
export function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";
}
