import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** A highlighted card that introduces an AI action. */
export function AiCallout({
  title,
  description,
  action,
  children,
  tone = "soft",
}: {
  title: string;
  description: string;
  action: ReactNode;
  children?: ReactNode;
  tone?: "soft" | "bold";
}) {
  return (
    <div
      className={cx(
        "rounded-xl p-4",
        tone === "bold" ? "bg-gradient-to-br from-indigo-600 to-violet-600 text-white" : "bg-gradient-to-br from-indigo-50 to-white ring-1 ring-indigo-100",
      )}
    >
      <p className="font-medium">✨ {title}</p>
      <p className={cx("mt-1 text-sm", tone === "bold" ? "text-indigo-100" : "text-slate-600")}>{description}</p>
      {children}
      <div className="mt-3">{action}</div>
    </div>
  );
}
