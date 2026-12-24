import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type BadgeTone = "neutral" | "warning" | "success" | "danger" | "info";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  warning: "bg-amber-100 text-amber-800 ring-amber-200",
  success: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  danger: "bg-red-100 text-red-800 ring-red-200",
  info: "bg-sky-100 text-sky-800 ring-sky-200",
};

export function Badge({ tone = "neutral", children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span className={cx("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1", TONES[tone])}>{children}</span>
  );
}
