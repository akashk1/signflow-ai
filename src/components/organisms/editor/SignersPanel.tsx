"use client";

import type { Field } from "@/lib/types";
import { Card, SectionHeading } from "../../atoms";
import { SignerEditRow, type EditableSigner } from "../../molecules";

interface Props {
  signers: EditableSigner[];
  fields: Field[];
  activeSigner: string | null;
  newSignerId: string | null;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onChange: (id: string, patch: Partial<EditableSigner>) => void;
  onRemove: (id: string) => void;
}

export function SignersPanel({ signers, fields, activeSigner, newSignerId, onSelect, onAdd, onChange, onRemove }: Props) {
  return (
    <Card>
      <SectionHeading
        action={
          <button onClick={onAdd} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            + Add signer
          </button>
        }
      >
        Signers
      </SectionHeading>
      {signers.length === 0 && <p className="text-sm text-slate-500">Add signers, or let AI find the parties.</p>}
      <ol className="space-y-2">
        {signers.map((s, i) => (
          <SignerEditRow
            key={s.id}
            signer={s}
            order={i + 1}
            fieldCount={fields.filter((f) => f.signerId === s.id).length}
            active={activeSigner === s.id}
            autoFocus={newSignerId === s.id}
            onSelect={() => onSelect(s.id)}
            onChange={(patch) => onChange(s.id, patch)}
            onRemove={() => onRemove(s.id)}
          />
        ))}
      </ol>
      {signers.length > 1 && <p className="mt-2 text-xs text-slate-400">Signers sign in this order. Select one, then place their fields.</p>}
    </Card>
  );
}
