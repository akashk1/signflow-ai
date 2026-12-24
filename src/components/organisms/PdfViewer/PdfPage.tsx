"use client";

import { forwardRef, useEffect, useRef, useState, type ReactNode } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

export type PageSize = { width: number; height: number };

export interface PdfPageProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  renderOverlay?: (page: number, size: PageSize) => ReactNode;
  onPageClick?: (page: number, point: { x: number; y: number }) => void;
  cursor?: string;
}

/** One page drawn to a canvas at the given width, with an overlay layer on top. */
export const PdfPage = forwardRef<HTMLDivElement, PdfPageProps>(function PdfPage(
  { pdf, pageNumber, width, renderOverlay, onPageClick, cursor },
  ref,
) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<PageSize | null>(null);

  useEffect(() => {
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    let cancelled = false;
    (async () => {
      const page = await pdf.getPage(pageNumber);
      const c = canvas.current;
      if (cancelled || !c) return;
      const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
      const ratio = window.devicePixelRatio || 1;
      c.width = Math.floor(viewport.width * ratio);
      c.height = Math.floor(viewport.height * ratio);
      c.style.width = `${viewport.width}px`;
      c.style.height = `${viewport.height}px`;
      setSize({ width: viewport.width, height: viewport.height });
      task = page.render({ canvas: c, viewport, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined });
      await task.promise.catch(() => undefined);
    })();
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageNumber, width]);

  function handleClick(e: React.MouseEvent<HTMLCanvasElement>) {
    if (!onPageClick || !size) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onPageClick(pageNumber, { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height });
  }

  return (
    <div ref={ref} className="relative mx-auto mb-6 rounded-sm bg-white shadow-md ring-1 ring-slate-200" data-page={pageNumber}>
      <canvas ref={canvas} className="block" style={{ cursor }} onClick={handleClick} />
      {size && renderOverlay && <div className="pointer-events-none absolute inset-0">{renderOverlay(pageNumber, size)}</div>}
      <span className="absolute -bottom-5 right-0 text-xs text-slate-400">
        Page {pageNumber} of {pdf.numPages}
      </span>
    </div>
  );
});
