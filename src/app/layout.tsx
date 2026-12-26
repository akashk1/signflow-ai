import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SiteHeader } from "@/components/organisms";
import { SESSION_COOKIE, passwordRequired } from "@/lib/session";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignFlow AI",
  description: "Send, sign and understand documents, with AI that reads the fine print.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const signedIn = passwordRequired() && (await cookies()).has(SESSION_COOKIE);
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <SiteHeader signedIn={signedIn} />
        {children}
      </body>
    </html>
  );
}
