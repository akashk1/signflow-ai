import Link from "next/link";
import type { SignDocument } from "@/lib/types";
import { StatusBadge } from "./StatusBadge";

export function DocumentListItem({ doc }: { doc: SignDocument }) {
  const signed = doc.signers.filter((s) => s.status === "signed").length;
  return (
    <li>
      <Link href={`/documents/${doc.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50">
        <div className="min-w-0">
          <p className="truncate font-medium">{doc.title}</p>
          <p className="text-xs text-slate-500">
            {doc.pageCount} page{doc.pageCount === 1 ? "" : "s"} · {doc.fields.length} fields · created{" "}
            {new Date(doc.createdAt).toLocaleDateString()}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-sm text-slate-500">
          {doc.signers.length > 0 && (
            <span>
              {signed}/{doc.signers.length} signed
            </span>
          )}
          <StatusBadge status={doc.status} />
        </div>
      </Link>
    </li>
  );
}
