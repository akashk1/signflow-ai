import type { Metadata } from "next";
import { SiteHeader } from "@/components/organisms";
import { passwordRequired } from "@/lib/session";
import { getViewer } from "@/lib/viewer";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignFlow AI",
  description: "Send, sign and understand documents, with AI that reads the fine print.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const viewer = await getViewer();
  // Sign out only makes sense with a password; demo visitors get a way in for the owner instead.
  const account = !passwordRequired() ? "none" : viewer?.kind === "owner" ? "owner" : viewer ? "visitor" : "none";
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <SiteHeader account={account} />
        {children}
      </body>
    </html>
  );
}
