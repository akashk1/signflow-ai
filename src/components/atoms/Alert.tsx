import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

type Tone = "success" | "error" | "warning";

const TONES: Record<Tone, string> = {
  success: "bg-emerald-50 text-emerald-800",
  error: "bg-red-50 text-red-700",
  warning: "bg-amber-50 text-amber-800",
};

export function Alert({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cx("rounded-lg p-3 text-sm", TONES[tone])}>
      {children}
    </p>
  );
}
