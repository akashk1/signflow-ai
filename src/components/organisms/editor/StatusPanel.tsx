"use client";

import { useEffect, useState } from "react";
import type { SignDocument } from "@/lib/types";
import { ButtonLink, Card, SectionHeading } from "../../atoms";
import { AuditTimeline, SignerStatusRow } from "../../molecules";

/** After sending: download, per-signer progress and links, and the audit trail. */
export function StatusPanel({ doc }: { doc: SignDocument }) {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  return (
    <>
      {doc.status === "completed" && (
        <ButtonLink variant="success" size="lg" fullWidth href={`/api/documents/${doc.id}/file?version=signed`}>
          ⬇ Download signed PDF
        </ButtonLink>
      )}
      <Card>
        <SectionHeading>Signers</SectionHeading>
        <ol className="space-y-3">
          {[...doc.signers]
            .sort((a, b) => a.order - b.order)
            .map((s) => (
              <SignerStatusRow key={s.id} signer={s} origin={origin} />
            ))}
        </ol>
      </Card>
      <Card>
        <SectionHeading>Audit trail</SectionHeading>
        <AuditTimeline events={doc.audit} />
        <p className="mt-3 break-all text-[10px] text-slate-400">SHA-256 {doc.signedHash ?? doc.originalHash}</p>
      </Card>
    </>
  );
}
