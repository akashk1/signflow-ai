"use client";

import { useRef } from "react";
import { clamp } from "@/lib/fields";

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

const MIN_W = 0.04;
const MIN_H = 0.015;

/**
 * Pointer handlers that move or resize a rect stored in page fractions (0–1),
 * converting pixel deltas using the page's on-screen size.
 */
export function useDragResize<T extends Rect>(rect: T, pageSize: { width: number; height: number }, onChange: (next: T) => void, enabled: boolean) {
  const start = useRef<{ px: number; py: number; rect: T; mode: "move" | "resize" } | null>(null);

  const begin = (mode: "move" | "resize") => (e: React.PointerEvent) => {
    if (!enabled) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { px: e.clientX, py: e.clientY, rect, mode };
  };

  const move = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    const dx = (e.clientX - s.px) / pageSize.width;
    const dy = (e.clientY - s.py) / pageSize.height;
    const r = s.rect;
    onChange(
      s.mode === "move"
        ? { ...r, x: clamp(r.x + dx, 0, 1 - r.width), y: clamp(r.y + dy, 0, 1 - r.height) }
        : { ...r, width: clamp(r.width + dx, MIN_W, 1 - r.x), height: clamp(r.height + dy, MIN_H, 1 - r.y) },
    );
  };

  const end = () => {
    start.current = null;
  };

  return {
    moveHandlers: { onPointerDown: begin("move"), onPointerMove: move, onPointerUp: end },
    resizeHandlers: { onPointerDown: begin("resize"), onPointerMove: move, onPointerUp: end },
  };
}

/** Absolute-position style for a normalized rect on a page of the given pixel size. */
export const rectStyle = (r: Rect, page: { width: number; height: number }) => ({
  left: r.x * page.width,
  top: r.y * page.height,
  width: r.width * page.width,
  height: r.height * page.height,
});
