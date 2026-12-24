"use client";

import type { Field } from "@/lib/types";
import type { EditableSigner } from "../../molecules";
import { PlacedField } from "../../molecules";
import type { PageSize } from "../PdfViewer";

interface Props {
  page: number;
  pageSize: PageSize;
  fields: Field[];
  signers: EditableSigner[];
  editable: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onChange: (f: Field) => void;
  onDelete: (id: string) => void;
}

/** The sender's fields on one page. */
export function EditorFieldsLayer({ page, pageSize, fields, signers, editable, selected, onSelect, onChange, onDelete }: Props) {
  const signerOf = (id: string) => signers.find((s) => s.id === id);
  return (
    <>
      {fields
        .filter((f) => f.page === page)
        .map((f) => (
          <PlacedField
            key={f.id}
            field={f}
            pageSize={pageSize}
            color={signerOf(f.signerId)?.color ?? "#64748b"}
            owner={signerOf(f.signerId)?.name || "Signer"}
            editable={editable}
            selected={selected === f.id}
            onSelect={() => onSelect(f.id)}
            onChange={onChange}
            onDelete={() => onDelete(f.id)}
          />
        ))}
    </>
  );
}
