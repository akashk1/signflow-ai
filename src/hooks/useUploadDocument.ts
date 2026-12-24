"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const SAMPLE = { url: "/samples/freelance-agreement.pdf", name: "Freelance Services Agreement.pdf" };

/** Uploads a PDF and opens it in the editor. */
export function useUploadDocument() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/documents", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      setBusy(false);
      setError(data.error ?? "Upload failed");
      return;
    }
    router.push(`/documents/${data.id}`);
  }

  async function uploadSample() {
    const blob = await (await fetch(SAMPLE.url)).blob();
    await upload(new File([blob], SAMPLE.name, { type: "application/pdf" }));
  }

  return { upload, uploadSample, busy, error };
}
