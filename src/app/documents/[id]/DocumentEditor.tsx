"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { useDocumentEditor } from "@/hooks/useDocumentEditor";
import { Alert, Button } from "@/components/atoms";
import { PageLoader, SegmentedControl, StatusBadge } from "@/components/molecules";
import { InsightsPanel, PdfViewer, type PdfViewerHandle } from "@/components/organisms";
import { AiDetectCard, EditorFieldsLayer, FieldToolbar, SignersPanel, StatusPanel } from "@/components/organisms/editor";
import { DocumentWorkspace } from "@/components/templates";

/** Sender's page: prepare a draft (fields + signers + AI), send it, then follow progress. */
export function DocumentEditor({ id }: { id: string }) {
  const editor = useDocumentEditor(id);
  const [tab, setTab] = useState<"setup" | "insights">("setup");
  const viewer = useRef<PdfViewerHandle>(null);
  const { doc, isDraft } = editor;

  if (editor.notFound) {
    return (
      <p className="p-10 text-center text-slate-500">
        Document not found. <Link className="text-indigo-600" href="/">Back</Link>
      </p>
    );
  }
  if (!doc) return <PageLoader />;

  const header = (
    <div className="flex flex-wrap items-center gap-3">
      <input
        value={editor.title}
        disabled={!isDraft}
        aria-label="Document title"
        onChange={(e) => editor.setTitle(e.target.value)}
        className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 text-xl font-semibold outline-none hover:bg-white focus:bg-white focus:ring-1 focus:ring-indigo-300 disabled:hover:bg-transparent"
      />
      <StatusBadge status={doc.status} />
      {isDraft && <span className="text-xs text-slate-400">{{ saving: "Saving…", saved: "Saved", idle: "" }[editor.saving]}</span>}
    </div>
  );

  const aside = (
    <>
      <SegmentedControl
        value={tab}
        onChange={setTab}
        options={[
          { value: "setup", label: isDraft ? "Prepare" : "Status" },
          { value: "insights", label: "✨ AI insights" },
        ]}
      />
      {editor.notice && <Alert tone={editor.notice.kind}>{editor.notice.text}</Alert>}
      {tab === "insights" ? (
        <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
          <InsightsPanel endpoint={`/api/documents/${id}/ai/insights`} initial={doc.insights} onJumpToPage={(p) => viewer.current?.scrollToPage(p)} />
        </div>
      ) : isDraft ? (
        <>
          <AiDetectCard detecting={editor.detecting} onDetect={editor.detectFields} />
          <SignersPanel
            signers={editor.signers}
            fields={editor.fields}
            activeSigner={editor.activeSigner}
            newSignerId={editor.newSignerId}
            onSelect={editor.setActiveSigner}
            onAdd={editor.addSigner}
            onChange={editor.updateSigner}
            onRemove={editor.removeSigner}
          />
          <Button variant="dark" size="lg" fullWidth onClick={editor.send}>
            Send for signature →
          </Button>
        </>
      ) : (
        <StatusPanel doc={doc} />
      )}
    </>
  );

  return (
    <DocumentWorkspace header={header} aside={aside}>
      {isDraft && <FieldToolbar tool={editor.tool} onToolChange={editor.setTool} />}
      <PdfViewer
        ref={viewer}
        url={`/api/documents/${id}/file`}
        cursor={editor.tool ? "crosshair" : "default"}
        onPageClick={editor.placeField}
        renderOverlay={(page, size) => (
          <EditorFieldsLayer
            page={page}
            pageSize={size}
            fields={editor.fields}
            signers={editor.signers}
            editable={!!isDraft}
            selected={editor.selected}
            onSelect={editor.setSelected}
            onChange={editor.updateField}
            onDelete={editor.deleteField}
          />
        )}
      />
    </DocumentWorkspace>
  );
}
