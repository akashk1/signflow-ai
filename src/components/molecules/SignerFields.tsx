"use client";

import type { CSSProperties } from "react";
import { FIELD_ICONS, FIELD_LABELS } from "@/lib/fields";
import type { Field } from "@/lib/types";
import { cx } from "@/lib/cx";

/* The pieces a signer sees on the page, one small component per field state. */

/** A completed field: the stamped image or the typed text. */
export function FieldValue({ field, value, style }: { field: Field; value: string; style: CSSProperties }) {
  if (value.startsWith("data:image")) {
    // The box takes the field's size; the image scales inside it, keeping its aspect ratio.
    // (An <img> ignores `inset: 0`, so it must not be the positioned element itself.)
    return (
      <span className="absolute overflow-hidden" style={style}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={value} alt={FIELD_LABELS[field.type]} className="h-full w-full object-contain object-left" />
      </span>
    );
  }
  return (
    <span className="absolute flex items-center truncate px-1 text-[12px] text-slate-900" style={style}>
      {value}
    </span>
  );
}

/** Someone else's field that isn't filled yet. */
export function OtherSignerField({ owner, style }: { owner?: string; style: CSSProperties }) {
  return (
    <div className="absolute rounded-sm border border-dashed border-slate-300 bg-slate-100/60 px-1 text-[10px] text-slate-400" style={style}>
      {owner}
    </div>
  );
}

/** One of my text, name or date fields, typed straight onto the page. */
export function FieldTextInput({ field, value, onChange, style }: { field: Field; value: string; onChange: (v: string) => void; style: CSSProperties }) {
  return (
    <input
      value={value}
      placeholder={field.label ?? FIELD_LABELS[field.type]}
      aria-label={field.label ?? FIELD_LABELS[field.type]}
      onChange={(e) => onChange(e.target.value)}
      className="pointer-events-auto absolute rounded-sm border border-indigo-400 bg-indigo-50/70 px-1 text-[12px] text-slate-900 outline-none focus:bg-white"
      style={style}
    />
  );
}

/** One of my signature or initials fields, still empty. */
export function SignHereButton({ field, highlight, disabled, onClick, style }: { field: Field; highlight: boolean; disabled: boolean; onClick: () => void; style: CSSProperties }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      style={style}
      className={cx(
        "pointer-events-auto absolute flex items-center justify-center rounded-sm border-2 border-amber-400 bg-amber-100/80 text-[11px] font-semibold text-amber-900 hover:bg-amber-200",
        highlight && "animate-pulse",
      )}
    >
      {FIELD_ICONS[field.type]} {field.type === "signature" ? "Sign here" : "Initial"}
    </button>
  );
}
