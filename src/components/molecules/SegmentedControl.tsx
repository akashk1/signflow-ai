"use client";

import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

interface Option<T extends string> {
  value: T;
  label: ReactNode;
}

/** Pill-style tab switcher. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  fullWidth = true,
}: {
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  fullWidth?: boolean;
}) {
  return (
    <div role="tablist" className={cx("rounded-lg bg-slate-100 p-1 text-sm", fullWidth ? "flex" : "inline-flex")}>
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "rounded-md px-4 py-1.5",
            fullWidth && "flex-1",
            value === o.value ? "bg-white font-medium shadow-sm" : "text-slate-600 hover:text-slate-900",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
