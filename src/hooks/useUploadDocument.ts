"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

// Vercel rejects request bodies over 4.5 MB, so uploads stop at 4 MB.
const MAX_BYTES = 4 * 1024 * 1024;
const SAMPLE = { url: "/samples/freelance-agreement.pdf", name: "Freelance Services Agreement.pdf" };

/** Uploads a PDF and opens it in the editor. */
export function useUploadDocument() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    // Checked here too, so a big file fails fast instead of after the whole upload.
    if (file.size > MAX_BYTES) return setError("PDF must be 4 MB or smaller.");
    setBusy(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch("/api/documents", { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Upload failed.");
      router.push(`/documents/${data.id}`);
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  }

  async function uploadSample() {
    const blob = await (await fetch(SAMPLE.url)).blob();
    await upload(new File([blob], SAMPLE.name, { type: "application/pdf" }));
  }

  return { upload, uploadSample, busy, error };
}
