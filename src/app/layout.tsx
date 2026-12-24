import type { Metadata } from "next";
import { SiteHeader } from "@/components/organisms";
import "./globals.css";

export const metadata: Metadata = {
  title: "SignFlow AI",
  description: "Send, sign and understand documents, with AI that reads the fine print.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
