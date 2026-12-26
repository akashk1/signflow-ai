import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, WORKSPACE_COOKIE, WORKSPACE_MAX_AGE, demoMode, isOwner, isWorkspaceId } from "@/lib/session";

export async function middleware(req: NextRequest) {
  if (await isOwner(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (demoMode()) {
    if (isWorkspaceId(req.cookies.get(WORKSPACE_COOKIE)?.value)) return NextResponse.next();
    // First visit: make a workspace. It's added to this request too, so the page sees it right away.
    const workspaceId = crypto.randomUUID();
    req.cookies.set(WORKSPACE_COOKIE, workspaceId);
    const res = NextResponse.next({ request: { headers: req.headers } });
    res.cookies.set(WORKSPACE_COOKIE, workspaceId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: WORKSPACE_MAX_AGE,
    });
    return res;
  }

  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  const login = new URL("/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(login);
}

// The sender's pages and APIs. /sign/*, /api/sign/* and /login stay public.
export const config = { matcher: ["/", "/documents/:path*", "/api/documents/:path*"] };
