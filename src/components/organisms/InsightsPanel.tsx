"use client";

import type { DocumentInsights } from "@/lib/types";
import { useInsights } from "@/hooks/useInsights";
import { Button } from "../atoms";
import { AiCallout, KeyTermsList, RiskCard } from "../molecules";

interface Props {
  endpoint: string;
  initial?: DocumentInsights;
  autoLoad?: boolean;
  onJumpToPage: (page: number) => void;
}

/** AI summary, key terms and risk flags. */
export function InsightsPanel({ endpoint, initial, autoLoad = false, onJumpToPage }: Props) {
  const { insights, loading, error, load } = useInsights(endpoint, initial, autoLoad);

  if (!insights) {
    return (
      <AiCallout
        title="Understand before you sign"
        description="Get a plain-English summary, the key terms, and clauses worth a second look."
        action={
          <Button size="md" loading={loading} onClick={load}>
            {loading ? "Reading the document…" : error ? "Try again" : "Summarize with AI"}
          </Button>
        }
      >
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      </AiCallout>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">{insights.documentType}</p>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">{insights.summary}</p>
        {insights.parties.length > 0 && <p className="mt-2 text-xs text-slate-500">Parties: {insights.parties.join(" · ")}</p>}
      </div>

      {insights.keyPoints.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Key terms</h3>
          <KeyTermsList items={insights.keyPoints} />
        </section>
      )}

      {insights.risks.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">Worth a closer look ({insights.risks.length})</h3>
          <ul className="space-y-2">
            {insights.risks.map((r, i) => (
              <li key={i}>
                <RiskCard risk={r} onJump={onJumpToPage} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-[11px] text-slate-400">AI-generated and can be wrong. This is not legal advice.</p>
    </div>
  );
}
