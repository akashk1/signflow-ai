import type { ReactNode } from "react";

export function SectionHeading({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="font-semibold">{children}</h2>
      {action}
    </div>
  );
}
