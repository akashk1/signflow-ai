"use client";

import { useState } from "react";
import { initialsOf, textToSignaturePng } from "@/lib/signature-image";
import { Button } from "../atoms";
import { DrawnSignaturePad, Modal, SegmentedControl, TypedSignaturePad } from "../molecules";

interface Props {
  kind: "signature" | "initials";
  defaultName: string;
  onCancel: () => void;
  onDone: (pngDataUrl: string) => void;
}

/** Type or draw a signature; both come out as a transparent PNG. */
export function SignatureModal({ kind, defaultName, onCancel, onDone }: Props) {
  const [mode, setMode] = useState<"type" | "draw">("type");
  const [typed, setTyped] = useState(kind === "initials" ? initialsOf(defaultName) : defaultName);
  const [drawn, setDrawn] = useState<string | null>(null);

  const canApply = mode === "type" ? typed.trim().length > 0 : !!drawn;
  const apply = () => onDone(mode === "type" ? textToSignaturePng(typed) : drawn!);

  return (
    <Modal
      title={kind === "signature" ? "Add your signature" : "Add your initials"}
      onClose={onCancel}
      footer={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button disabled={!canApply} onClick={apply}>
            Apply
          </Button>
        </>
      }
    >
      <SegmentedControl
        fullWidth={false}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setDrawn(null);
        }}
        options={[
          { value: "type", label: "Type" },
          { value: "draw", label: "Draw" },
        ]}
      />
      <div className="mt-4">{mode === "type" ? <TypedSignaturePad value={typed} onChange={setTyped} /> : <DrawnSignaturePad onChange={setDrawn} />}</div>
      <p className="mt-4 text-xs text-slate-500">
        By clicking Apply, you agree this is your electronic {kind} and has the same effect as signing by hand.
      </p>
    </Modal>
  );
}
