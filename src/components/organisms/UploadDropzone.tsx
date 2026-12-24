"use client";

import { useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { useUploadDocument } from "@/hooks/useUploadDocument";
import { Button } from "../atoms";

export function UploadDropzone() {
  const { upload, uploadSample, busy, error } = useUploadDocument();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) void upload(file);
      }}
      className={cx("rounded-2xl border-2 border-dashed p-10 text-center transition", dragging ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-white")}
    >
      <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-indigo-50 text-2xl">📄</div>
      <h2 className="text-lg font-semibold">Upload a PDF to get it signed</h2>
      <p className="mt-1 text-sm text-slate-500">Drag and drop, or choose a file. AI will find where everyone needs to sign.</p>
      <div className="mt-5 flex items-center justify-center gap-3">
        <Button loading={busy} onClick={() => input.current?.click()}>
          Choose PDF
        </Button>
        <Button variant="secondary" disabled={busy} onClick={uploadSample}>
          Try a sample contract
        </Button>
      </div>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void upload(file);
        }}
      />
    </div>
  );
}
