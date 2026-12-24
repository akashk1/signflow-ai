"use client";

import { useRef, useState } from "react";
import { isImageField } from "@/lib/fields";
import type { Field } from "@/lib/types";
import { useSigningSession } from "@/hooks/useSigningSession";
import { Alert, ButtonLink } from "@/components/atoms";
import { CenteredMessage, PageLoader } from "@/components/molecules";
import { PdfViewer, SignatureModal, type PdfViewerHandle } from "@/components/organisms";
import { AssistantSidebar, SignerFieldsLayer, SigningFooter } from "@/components/organisms/signing";
import { DocumentWorkspace } from "@/components/templates";

/** Signer's page: read with AI help, fill my fields, finish. */
export function SignerView({ token }: { token: string }) {
  const session = useSigningSession(token);
  const [modalField, setModalField] = useState<Field | null>(null);
  const viewer = useRef<PdfViewerHandle>(null);
  const { doc, me, waiting } = session;

  if (session.error) return <CenteredMessage title="Link not available" body={session.error} />;
  if (!doc || !me) return <PageLoader />;
  if (session.done === "completed") {
    return (
      <CenteredMessage title="All done! 🎉" body="Everyone has signed. Your copy includes a certificate with the full audit trail.">
        <ButtonLink variant="success" href={`/api/sign/${token}/file?version=signed`}>
          Download signed PDF
        </ButtonLink>
      </CenteredMessage>
    );
  }
  if (session.done === "signed" || me.status === "signed") {
    return <CenteredMessage title="Thanks, you've signed ✓" body="We'll let the next signer know. You can close this page." />;
  }
  if (doc.status === "completed") return <CenteredMessage title="This document is complete" body="Every signer has finished." />;

  /** Scroll to a field; image fields reuse the adopted signature or open the modal. */
  function goTo(field: Field) {
    viewer.current?.scrollToPage(field.page, false);
    if (isImageField(field.type) && !session.tryReuse(field)) setModalField(field);
  }

  const header = (
    <>
      <p className="text-sm text-slate-500">Hi {me.name}, you&apos;ve been asked to sign</p>
      <h1 className="text-xl font-semibold">{doc.title}</h1>
      {waiting && (
        <div className="mt-4">
          <Alert tone="warning">{waiting} needs to sign before you. You can read the document and use the AI assistant in the meantime.</Alert>
        </div>
      )}
    </>
  );

  return (
    <>
      <DocumentWorkspace
        wideAside
        bottomPadding
        header={header}
        aside={<AssistantSidebar token={token} insights={doc.insights} onJumpToPage={(p) => viewer.current?.scrollToPage(p)} />}
      >
        <PdfViewer
          ref={viewer}
          url={`/api/sign/${token}/file`}
          renderOverlay={(page, size) => (
            <SignerFieldsLayer
              page={page}
              pageSize={size}
              doc={doc}
              values={session.values}
              nextFieldId={session.next?.id}
              locked={!!waiting}
              onValue={session.setValue}
              onOpenSignature={setModalField}
            />
          )}
        />
      </DocumentWorkspace>

      <SigningFooter
        completed={session.myFields.length - session.remaining.length}
        total={session.myFields.length}
        error={session.submitError}
        locked={!!waiting}
        submitting={session.submitting}
        onNext={() => session.next && goTo(session.next)}
        onFinish={session.finish}
      />

      {modalField && (
        <SignatureModal
          kind={modalField.type === "initials" ? "initials" : "signature"}
          defaultName={me.name}
          onCancel={() => setModalField(null)}
          onDone={(png) => {
            session.adopt(modalField, png);
            setModalField(null);
          }}
        />
      )}
    </>
  );
}
