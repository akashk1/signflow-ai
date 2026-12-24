"use client";

import { useState } from "react";
import type { DocumentInsights } from "@/lib/types";
import { SegmentedControl } from "../../molecules";
import { AskPanel } from "../AskPanel";
import { InsightsPanel } from "../InsightsPanel";

/** The signer's AI helper: summary and risks, or chat. */
export function AssistantSidebar({ token, insights, onJumpToPage }: { token: string; insights?: DocumentInsights; onJumpToPage: (page: number) => void }) {
  const [tab, setTab] = useState<"summary" | "ask">("summary");
  return (
    <div className="flex flex-col rounded-xl bg-white p-4 ring-1 ring-slate-200 lg:h-[calc(100vh-8rem)]">
      <div className="mb-4">
        <SegmentedControl
          value={tab}
          onChange={setTab}
          options={[
            { value: "summary", label: "✨ Summary & risks" },
            { value: "ask", label: "💬 Ask the document" },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "summary" ? (
          <InsightsPanel endpoint={`/api/sign/${token}/ai/insights`} initial={insights} autoLoad onJumpToPage={onJumpToPage} />
        ) : (
          <AskPanel endpoint={`/api/sign/${token}/ai/ask`} onJumpToPage={onJumpToPage} />
        )}
      </div>
    </div>
  );
}
