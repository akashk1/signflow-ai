"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { Alert } from "../../atoms";
import { PdfPage, type PdfPageProps } from "./PdfPage";
import { usePdfDocument } from "./usePdfDocument";
import { useElementWidth } from "./useElementWidth";

export interface PdfViewerHandle {
  scrollToPage: (page: number, flash?: boolean) => void;
}

type Props = { url: string } & Pick<PdfPageProps, "renderOverlay" | "onPageClick" | "cursor">;

/** Renders every page of a PDF, fit to the container width. */
export const PdfViewer = forwardRef<PdfViewerHandle, Props>(function PdfViewer({ url, ...pageProps }, ref) {
  const { pdf, error } = usePdfDocument(url);
  const { ref: container, width } = useElementWidth<HTMLDivElement>();
  const pages = useRef<(HTMLDivElement | null)[]>([]);

  useImperativeHandle(ref, () => ({
    scrollToPage(page, flash = true) {
      const el = pages.current[page - 1];
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      if (!flash) return;
      el.classList.remove("flash");
      void el.offsetWidth; // restart the animation
      el.classList.add("flash");
    },
  }));

  return (
    <div ref={container} className="w-full">
      {error && <Alert tone="error">{error}</Alert>}
      {!pdf && !error && <div className="aspect-[8.5/11] w-full animate-pulse rounded-lg bg-slate-200" />}
      {pdf &&
        width > 0 &&
        Array.from({ length: pdf.numPages }, (_, i) => (
          <PdfPage
            key={i}
            ref={(el) => {
              pages.current[i] = el;
            }}
            pdf={pdf}
            pageNumber={i + 1}
            width={width}
            {...pageProps}
          />
        ))}
    </div>
  );
});
