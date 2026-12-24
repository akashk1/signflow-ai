import { forwardRef, type InputHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

type Appearance = "boxed" | "inline";

const APPEARANCE: Record<Appearance, string> = {
  boxed: "rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500",
  inline: "rounded border-0 bg-transparent px-1 py-0.5 text-sm focus:bg-slate-50",
};

export const TextInput = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { appearance?: Appearance }>(
  function TextInput({ appearance = "boxed", className, ...rest }, ref) {
    return <input ref={ref} {...rest} className={cx("min-w-0 outline-none", APPEARANCE[appearance], className)} />;
  },
);
