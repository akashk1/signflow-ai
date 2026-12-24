"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { isImageField } from "@/lib/fields";
import type { Field, SignDocument, Signer } from "@/lib/types";

export type SignerDoc = Omit<SignDocument, "signers"> & {
  signers: Omit<Signer, "token">[];
  currentSignerId: string;
  waitingOn: string | null;
};

/** Loads a signing link and tracks the signer's answers until they finish. */
export function useSigningSession(token: string) {
  const [doc, setDoc] = useState<SignerDoc | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [done, setDone] = useState<"signed" | "completed" | null>(null);
  // The first signature/initials a signer adopts is reused for their other fields of that kind.
  const adopted = useRef<Partial<Record<Field["type"], string>>>({});

  useEffect(() => {
    fetch(`/api/sign/${token}`).then(async (r) => {
      const data = await r.json();
      if (r.ok) setDoc(data);
      else setError(data.error);
    });
  }, [token]);

  const me = doc?.signers.find((s) => s.id === doc.currentSignerId);
  const myFields = useMemo(
    () => (doc ? doc.fields.filter((f) => f.signerId === doc.currentSignerId).sort((a, b) => a.page - b.page || a.y - b.y) : []),
    [doc],
  );

  // Pre-fill name and today's date.
  useEffect(() => {
    if (!me) return;
    const today = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
    setValues((v) => {
      const next = { ...v };
      for (const f of myFields) {
        if (next[f.id]) continue;
        if (f.type === "name") next[f.id] = me.name;
        if (f.type === "date") next[f.id] = today;
      }
      return next;
    });
  }, [me, myFields]);

  const setValue = (fieldId: string, value: string) => setValues((v) => ({ ...v, [fieldId]: value }));

  /** Apply a signature drawn or typed in the modal, and remember it for reuse. */
  function adopt(field: Field, png: string) {
    adopted.current[field.type] = png;
    setValue(field.id, png);
  }

  /** Fill an image field with the adopted signature if there is one. Returns false if the modal is needed. */
  function tryReuse(field: Field) {
    const png = isImageField(field.type) ? adopted.current[field.type] : undefined;
    if (png) setValue(field.id, png);
    return !!png;
  }

  const remaining = myFields.filter((f) => f.required && !values[f.id]);

  async function finish() {
    setSubmitting(true);
    setSubmitError(null);
    const r = await fetch(`/api/sign/${token}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ values }),
    });
    const data = await r.json();
    setSubmitting(false);
    if (!r.ok) return setSubmitError(data.error);
    setDone(data.completed ? "completed" : "signed");
  }

  return {
    doc, me, error, myFields, values, setValue, adopt, tryReuse,
    remaining, next: remaining[0], waiting: doc?.waitingOn ?? null,
    finish, submitting, submitError, done,
  };
}
