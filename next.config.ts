import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf.js is used on the server for text extraction; keep it out of the bundle.
  serverExternalPackages: ["pdfjs-dist"],
  // pdf.js loads @napi-rs/canvas (and its native binary for the platform) with a runtime require,
  // which file tracing misses. Ship it with the API routes so pdf.js works on Vercel.
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/@napi-rs/canvas*/**/*"],
  },
};

export default nextConfig;
