import type { ReactNode } from "react";

/** Full-page message card for end states (done, invalid link, ...). */
export function CenteredMessage({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="mx-auto mt-24 max-w-md rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-slate-600">{body}</p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}
