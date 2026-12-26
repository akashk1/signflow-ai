import "server-only";

export interface TextItem {
  id: string; // "p{page}-{index}", stable across calls for the same file
  page: number;
  str: string;
  // PDF points, top-left origin
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PageText {
  page: number;
  width: number;
  height: number;
  items: TextItem[];
}

/**
 * Loads pdf.js and runs its worker on this thread. pdf.js would otherwise import the worker from a
 * path built at runtime, which Vercel's file tracing can't see, so the file was missing once deployed
 * and every PDF failed to open. Importing it here by name makes the build include it.
 */
async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const g = globalThis as { pdfjsWorker?: unknown };
  g.pdfjsWorker ??= await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  return pdfjs;
}

/** Extracts every text run with its position, using pdf.js on the server. */
export async function extractText(bytes: Uint8Array): Promise<PageText[]> {
  const { getDocument } = await loadPdfJs();
  // pdf.js takes ownership of the buffer, so hand it a copy.
  const pdf = await getDocument({ data: bytes.slice(), useSystemFonts: true, isEvalSupported: false }).promise;
  const pages: PageText[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const { width, height } = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items: TextItem[] = [];
    content.items.forEach((raw, index) => {
      if (!("str" in raw) || !raw.str.trim()) return;
      const h = raw.height || Math.abs(raw.transform[3]) || 10;
      items.push({
        id: `p${p}-${index}`,
        page: p,
        str: raw.str,
        x: raw.transform[4],
        y: height - raw.transform[5] - h, // flip to top-left origin
        width: raw.width,
        height: h,
      });
    });
    pages.push({ page: p, width, height, items });
  }
  await pdf.destroy();
  return pages;
}

export async function countPages(bytes: Uint8Array) {
  const { getDocument } = await loadPdfJs();
  const pdf = await getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  const n = pdf.numPages;
  await pdf.destroy();
  return n;
}
