import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { cx } from "@/lib/cx";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "ghost" | "dark" | "success" | "warning" | "inverse";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-indigo-600 text-white hover:bg-indigo-700",
  secondary: "border border-slate-300 bg-white text-slate-900 hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100",
  dark: "bg-slate-900 text-white hover:bg-slate-700",
  success: "bg-emerald-600 text-white hover:bg-emerald-700",
  warning: "bg-amber-400 text-amber-950 hover:bg-amber-300",
  inverse: "bg-white text-indigo-700 hover:bg-indigo-50",
};

const SIZES: Record<Size, string> = {
  sm: "rounded-md px-2.5 py-1 text-xs",
  md: "rounded-lg px-4 py-2 text-sm",
  lg: "rounded-xl px-5 py-3 text-sm",
};

interface StyleProps {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

export const buttonClasses = ({ variant = "primary", size = "md", fullWidth }: StyleProps, extra?: string) =>
  cx(
    "inline-flex items-center justify-center gap-2 font-medium transition disabled:cursor-not-allowed disabled:opacity-50",
    VARIANTS[variant],
    SIZES[size],
    fullWidth && "w-full",
    extra,
  );

export function Button({
  variant,
  size,
  fullWidth,
  loading,
  className,
  children,
  disabled,
  ...rest
}: StyleProps & { loading?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...rest} disabled={disabled || loading} className={buttonClasses({ variant, size, fullWidth }, className)}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, size, fullWidth, className, ...rest }: StyleProps & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a {...rest} className={buttonClasses({ variant, size, fullWidth }, className)} />;
}
