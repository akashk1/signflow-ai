import type { Signer } from "@/lib/types";
import { ColorDot } from "../atoms";
import { CopyLinkField } from "./CopyLinkField";

/** A signer after sending: progress, whether their invite was emailed, and their private link until they've signed. */
export function SignerStatusRow({ signer, origin }: { signer: Signer; origin: string }) {
  const signed = signer.status === "signed";
  return (
    <li className="text-sm">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 font-medium">
          <ColorDot color={signer.color} /> {signer.order}. {signer.name}
        </span>
        <span className={`text-xs capitalize ${signed ? "text-emerald-600" : "text-slate-500"}`}>{signed ? "✓ signed" : signer.status}</span>
      </div>
      {!signed && (
        <div className="mt-1 space-y-1">
          {signer.invitedAt && (
            <p className="text-xs text-slate-500">📧 Invite emailed to {signer.email}</p>
          )}
          <CopyLinkField url={`${origin}/sign/${signer.token}`} />
        </div>
      )}
    </li>
  );
}
