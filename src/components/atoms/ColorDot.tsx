import { cx } from "@/lib/cx";

/** A signer's color marker, optionally numbered with their signing order. */
export function ColorDot({ color, label, className }: { color: string; label?: string | number; className?: string }) {
  if (label === undefined) return <span className={cx("inline-block h-2.5 w-2.5 shrink-0 rounded-full", className)} style={{ background: color }} />;
  return (
    <span
      className={cx("grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white", className)}
      style={{ background: color }}
    >
      {label}
    </span>
  );
}
