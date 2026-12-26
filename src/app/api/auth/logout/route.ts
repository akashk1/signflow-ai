import { NextResponse } from "next/server";
import { SESSION_COOKIE, demoMode } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL(demoMode() ? "/" : "/login", req.url), 303);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
