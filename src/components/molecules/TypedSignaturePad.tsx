"use client";

import { TextInput } from "../atoms";

export function TypedSignaturePad({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  return (
    <div>
      <TextInput autoFocus value={value} maxLength={60} aria-label="Type your name" onChange={(e) => onChange(e.target.value)} className="w-full" />
      <div className="mt-3 grid h-28 place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50">
        <span className="text-5xl text-indigo-950" style={{ fontFamily: "var(--font-script)" }}>
          {value || " "}
        </span>
      </div>
    </div>
  );
}
