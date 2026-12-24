"use client";

import { FIELD_ICONS, FIELD_LABELS } from "@/lib/fields";
import type { Field } from "@/lib/types";
import { rectStyle, useDragResize } from "@/hooks/useDragResize";

interface Props {
  field: Field;
  pageSize: { width: number; height: number };
  color: string;
  owner: string;
  editable: boolean;
  selected: boolean;
  onSelect: () => void;
  onChange: (f: Field) => void;
  onDelete: () => void;
}

/** A field as the sender sees it: colored by signer, draggable and resizable while in draft. */
export function PlacedField({ field, pageSize, color, owner, editable, selected, onSelect, onChange, onDelete }: Props) {
  const { moveHandlers, resizeHandlers } = useDragResize(field, pageSize, onChange, editable);

  return (
    <div
      className={`pointer-events-auto absolute flex select-none items-center rounded-sm text-[11px] font-medium ${editable ? "cursor-move" : ""}`}
      style={{ ...rectStyle(field, pageSize), background: `${color}22`, border: `1.5px ${selected ? "solid" : "dashed"} ${color}`, color }}
      {...moveHandlers}
      onPointerDown={(e) => {
        onSelect();
        moveHandlers.onPointerDown(e);
      }}
      title={`${FIELD_LABELS[field.type]} · ${owner}${field.source === "ai" ? " · placed by AI" : ""}`}
    >
      <span className="truncate px-1.5">
        {FIELD_ICONS[field.type]} {FIELD_LABELS[field.type]} <span className="opacity-60">· {owner}</span>
        {field.source === "ai" && <span className="ml-1 opacity-70">✨</span>}
      </span>
      {editable && selected && (
        <>
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onDelete}
            className="absolute -right-2.5 -top-2.5 grid h-5 w-5 place-items-center rounded-full bg-white text-xs text-red-600 shadow ring-1 ring-slate-200"
            aria-label="Delete field"
          >
            ×
          </button>
          <span
            {...resizeHandlers}
            aria-label="Resize field"
            className="absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-se-resize rounded-sm bg-white"
            style={{ boxShadow: `0 0 0 2px ${color}` }}
          />
        </>
      )}
    </div>
  );
}
