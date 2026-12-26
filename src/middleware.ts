import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, isSignedIn } from "@/lib/session";

export async function middleware(req: NextRequest) {
  if (await isSignedIn(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  const login = new URL("/login", req.url);
  login.searchParams.set("next", req.nextUrl.pathname + req.nextUrl.search);
  return NextResponse.redirect(login);
}

// The sender's pages and APIs. /sign/*, /api/sign/* and /login stay public.
export const config = { matcher: ["/", "/documents/:path*", "/api/documents/:path*"] };
