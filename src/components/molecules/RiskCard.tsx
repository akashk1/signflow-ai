import type { DocumentInsights } from "@/lib/types";
import { SeverityBadge } from "./StatusBadge";

type Risk = DocumentInsights["risks"][number];

/** One flagged clause. Clicking it jumps to the page it quotes. */
export function RiskCard({ risk, onJump }: { risk: Risk; onJump: (page: number) => void }) {
  return (
    <button
      onClick={() => onJump(risk.page)}
      className="w-full rounded-lg p-3 text-left ring-1 ring-slate-200 transition hover:bg-slate-50 hover:ring-indigo-300"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium">{risk.title}</span>
        <SeverityBadge severity={risk.severity} />
      </div>
      <p className="mt-1 text-xs text-slate-600">{risk.explanation}</p>
      <p className="mt-2 border-l-2 border-slate-300 pl-2 text-xs italic text-slate-500">
        “{risk.quote}” <span className="not-italic text-indigo-600">· p.{risk.page} →</span>
      </p>
    </button>
  );
}
