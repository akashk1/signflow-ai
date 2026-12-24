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

/** Extracts every text run with its position, using pdf.js on the server. */
export async function extractText(bytes: Uint8Array): Promise<PageText[]> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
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
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: bytes.slice(), isEvalSupported: false }).promise;
  const n = pdf.numPages;
  await pdf.destroy();
  return n;
}
