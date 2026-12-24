import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Two-column page: the document on the left, a sticky side panel on the right. */
export function DocumentWorkspace({ header, children, aside, wideAside = false, bottomPadding = false }: {
  header: ReactNode;
  children: ReactNode;
  aside: ReactNode;
  wideAside?: boolean;
  bottomPadding?: boolean;
}) {
  return (
    <div className={cx("mx-auto grid max-w-7xl gap-6 px-4 pt-6", bottomPadding ? "pb-28" : "pb-6", wideAside ? "lg:grid-cols-[1fr_400px]" : "lg:grid-cols-[1fr_380px]")}>
      <div className="min-w-0">
        <div className="mb-4">{header}</div>
        {children}
      </div>
      <aside className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">{aside}</aside>
    </div>
  );
}
