import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export function ChatBubble({ from, children }: { from: "user" | "assistant"; children: ReactNode }) {
  return (
    <div
      className={cx(
        "whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed",
        from === "user" ? "ml-8 rounded-br-sm bg-indigo-600 text-white" : "mr-4 rounded-bl-sm bg-slate-100 text-slate-800",
      )}
    >
      {children}
    </div>
  );
}
