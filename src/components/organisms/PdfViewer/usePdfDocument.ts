"use client";

import { useEffect, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { loadPdfJs } from "./loadPdfJs";

/** Loads a PDF from a URL and cleans it up on unmount. */
export function usePdfDocument(url: string) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;
    (async () => {
      try {
        const pdfjs = await loadPdfJs();
        loaded = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
        if (!cancelled) setPdf(loaded);
      } catch (err) {
        console.error("PDF load failed", err);
        if (!cancelled) setError("Could not load the PDF.");
      }
    })();
    return () => {
      cancelled = true;
      void loaded?.destroy();
    };
  }, [url]);

  return { pdf, error };
}
