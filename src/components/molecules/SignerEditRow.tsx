"use client";

import { ColorDot, TextInput } from "../atoms";

export interface EditableSigner {
  id: string;
  name: string;
  email: string;
  color: string;
}

interface Props {
  signer: EditableSigner;
  order: number;
  fieldCount: number;
  active: boolean;
  autoFocus?: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<EditableSigner>) => void;
  onRemove: () => void;
}

/** A signer in the editor: name, email, and how many fields they own. */
export function SignerEditRow({ signer, order, fieldCount, active, autoFocus, onSelect, onChange, onRemove }: Props) {
  return (
    <li
      onClick={onSelect}
      className="cursor-pointer rounded-lg p-2 ring-1 ring-slate-200"
      style={active ? { boxShadow: `0 0 0 2px ${signer.color}` } : undefined}
    >
      <div className="flex items-center gap-2">
        <ColorDot color={signer.color} label={order} />
        <TextInput
          appearance="inline"
          autoFocus={autoFocus}
          placeholder="Full name"
          aria-label={`Signer ${order} name`}
          value={signer.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className="flex-1"
        />
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="text-slate-400 hover:text-red-600"
          aria-label="Remove signer"
        >
          ×
        </button>
      </div>
      <TextInput
        appearance="inline"
        placeholder="Email (optional)"
        aria-label={`Signer ${order} email`}
        value={signer.email}
        onChange={(e) => onChange({ email: e.target.value })}
        className="mt-1 w-full pl-9 text-xs text-slate-500"
      />
      <p className="pl-9 text-[11px] text-slate-400">{fieldCount} fields</p>
    </li>
  );
}
