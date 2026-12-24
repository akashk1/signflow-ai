import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf.js is used on the server for text extraction; keep it out of the bundle.
  serverExternalPackages: ["pdfjs-dist"],
};

export default nextConfig;
