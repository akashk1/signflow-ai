"use client";

import { isImageField } from "@/lib/fields";
import type { Field } from "@/lib/types";
import type { SignerDoc } from "@/hooks/useSigningSession";
import { rectStyle } from "@/hooks/useDragResize";
import { FieldTextInput, FieldValue, OtherSignerField, SignHereButton } from "../../molecules";
import type { PageSize } from "../PdfViewer";

interface Props {
  page: number;
  pageSize: PageSize;
  doc: SignerDoc;
  values: Record<string, string>;
  nextFieldId?: string;
  locked: boolean;
  onValue: (fieldId: string, value: string) => void;
  onOpenSignature: (field: Field) => void;
}

/** Every field on one page, as the current signer sees it. */
export function SignerFieldsLayer({ page, pageSize, doc, values, nextFieldId, locked, onValue, onOpenSignature }: Props) {
  return (
    <>
      {doc.fields
        .filter((f) => f.page === page)
        .map((f) => {
          const style = rectStyle(f, pageSize);
          const mine = f.signerId === doc.currentSignerId;
          const value = mine ? values[f.id] : f.value;

          if (!mine) {
            const owner = doc.signers.find((s) => s.id === f.signerId)?.name;
            return value ? <FieldValue key={f.id} field={f} value={value} style={style} /> : <OtherSignerField key={f.id} owner={owner} style={style} />;
          }
          if (!isImageField(f.type) && !locked) {
            return <FieldTextInput key={f.id} field={f} value={value ?? ""} onChange={(v) => onValue(f.id, v)} style={style} />;
          }
          if (value) {
            return (
              <button key={f.id} onClick={() => !locked && onOpenSignature(f)} className="pointer-events-auto absolute" style={style} title="Click to change">
                <FieldValue field={f} value={value} style={{ inset: 0 }} />
              </button>
            );
          }
          return <SignHereButton key={f.id} field={f} highlight={nextFieldId === f.id} disabled={locked} onClick={() => onOpenSignature(f)} style={style} />;
        })}
    </>
  );
}
