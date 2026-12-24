import type { AuditEvent } from "@/lib/types";

/** Newest-first list of everything that happened to a document. */
export function AuditTimeline({ events }: { events: AuditEvent[] }) {
  return (
    <ol className="space-y-2 border-l border-slate-200 pl-3">
      {[...events].reverse().map((e, i) => (
        <li key={i} className="text-xs">
          <p className={e.action === "email_failed" ? "text-rose-600" : undefined}>
            <span className="font-medium capitalize">{e.action.replace("_", " ")}</span> · {e.actor}
          </p>
          <p className="text-slate-400">
            {new Date(e.at).toLocaleString()}
            {e.detail ? ` · ${e.detail}` : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}
