import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, passwordRequired, safeEqual, safeNext, senderPassword, sessionValue } from "@/lib/session";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const form = await req.formData();
  const next = safeNext(form.get("next"));
  const password = String(form.get("password") ?? "");

  if (!passwordRequired()) return NextResponse.redirect(new URL(next, req.url), 303);

  if (!safeEqual(password, senderPassword())) {
    await new Promise((r) => setTimeout(r, 500)); // slows down guessing
    const back = new URL("/login", req.url);
    back.searchParams.set("next", next);
    back.searchParams.set("error", "1");
    return NextResponse.redirect(back, 303);
  }

  const res = NextResponse.redirect(new URL(next, req.url), 303);
  res.cookies.set(SESSION_COOKIE, await sessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
