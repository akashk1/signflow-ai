"use client";

import { FIELD_ICONS, FIELD_LABELS } from "@/lib/fields";
import { FIELD_TYPES, type FieldType } from "@/lib/types";
import { cx } from "@/lib/cx";

/** Sticky palette for choosing which kind of field to place next. */
export function FieldToolbar({ tool, onToolChange }: { tool: FieldType | null; onToolChange: (t: FieldType | null) => void }) {
  return (
    <div className="sticky top-14 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
      <span className="px-2 text-xs font-medium text-slate-500">Place:</span>
      {FIELD_TYPES.map((t) => (
        <button
          key={t}
          aria-pressed={tool === t}
          onClick={() => onToolChange(tool === t ? null : t)}
          className={cx("rounded-lg px-3 py-1.5 text-sm", tool === t ? "bg-indigo-600 text-white" : "hover:bg-slate-100")}
        >
          {FIELD_ICONS[t]} {FIELD_LABELS[t]}
        </button>
      ))}
      {tool && <span className="ml-auto pr-2 text-xs text-indigo-600">Click on the page to place · Esc to stop</span>}
    </div>
  );
}
