type PdfJs = typeof import("pdfjs-dist");

let pdfjsPromise: Promise<PdfJs> | null = null;

/**
 * pdf.js is served from /public/pdfjs (copied on `npm install`) and loaded as a native ES module.
 * This avoids webpack's trouble with pdf.js v5's pre-bundled build.
 */
export function loadPdfJs() {
  pdfjsPromise ??= (import(/* webpackIgnore: true */ "/pdfjs/pdf.min.mjs" as string) as Promise<PdfJs>).then((m) => {
    m.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
    return m;
  });
  return pdfjsPromise;
}
