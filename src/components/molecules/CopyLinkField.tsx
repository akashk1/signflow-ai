"use client";

import { useState } from "react";
import { Button, ButtonLink, TextInput } from "../atoms";

export function CopyLinkField({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex gap-1">
      <TextInput readOnly value={url} aria-label="Signing link" className="flex-1 bg-slate-50 !px-2 !py-1 text-xs text-slate-500" />
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          void navigator.clipboard.writeText(url);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
      <ButtonLink size="sm" variant="ghost" href={url} target="_blank" className="text-indigo-700">
        Open
      </ButtonLink>
    </div>
  );
}
