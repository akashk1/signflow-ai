import type { DocumentInsights } from "@/lib/types";

export function KeyTermsList({ items }: { items: DocumentInsights["keyPoints"] }) {
  return (
    <dl className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
      {items.map((k, i) => (
        <div key={i} className="flex justify-between gap-3 px-3 py-2 text-sm">
          <dt className="text-slate-500">{k.label}</dt>
          <dd className="text-right font-medium">{k.value}</dd>
        </div>
      ))}
    </dl>
  );
}
