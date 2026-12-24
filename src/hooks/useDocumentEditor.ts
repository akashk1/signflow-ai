"use client";

import { nanoid } from "nanoid";
import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_FIELD_SIZE, clamp } from "@/lib/fields";
import { SIGNER_COLORS, type Field, type FieldType, type SignDocument } from "@/lib/types";
import type { EditableSigner } from "@/components/molecules";

export type Notice = { kind: "success" | "error"; text: string } | null;

const AUTOSAVE_MS = 600;
const POLL_MS = 4000;

const toEditable = (d: SignDocument): EditableSigner[] => d.signers.map(({ id, name, email, color }) => ({ id, name, email, color }));

/** All state and actions for the sender's editor: load, autosave, place fields, AI detect, send, poll. */
export function useDocumentEditor(id: string) {
  const [doc, setDoc] = useState<SignDocument | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [title, setTitleState] = useState("");
  const [signers, setSignersState] = useState<EditableSigner[]>([]);
  const [fields, setFieldsState] = useState<Field[]>([]);
  const [activeSigner, setActiveSigner] = useState<string | null>(null);
  const [newSignerId, setNewSignerId] = useState<string | null>(null);
  const [tool, setTool] = useState<FieldType | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved">("idle");
  const [detecting, setDetecting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const dirty = useRef(false);

  const isDraft = doc?.status === "draft";

  const hydrate = useCallback((d: SignDocument) => {
    dirty.current = false;
    setDoc(d);
    setTitleState(d.title);
    setSignersState(toEditable(d));
    setFieldsState(d.fields);
    setActiveSigner((cur) => (cur && d.signers.some((s) => s.id === cur) ? cur : d.signers[0]?.id ?? null));
  }, []);

  // Edits made by the user mark the draft dirty so it autosaves.
  function markDirty<T>(setter: (v: T) => void) {
    return (v: T) => {
      dirty.current = true;
      setter(v);
    };
  }
  const setTitle = markDirty(setTitleState);
  const setSigners = markDirty(setSignersState);
  const setFields = markDirty(setFieldsState);

  useEffect(() => {
    fetch(`/api/documents/${id}`).then(async (r) => (r.ok ? hydrate(await r.json()) : setNotFound(true)));
  }, [id, hydrate]);

  const saveNow = useCallback(
    () =>
      fetch(`/api/documents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, signers, fields }),
      }),
    [id, title, signers, fields],
  );

  useEffect(() => {
    if (!dirty.current || !isDraft) return;
    setSaving("saving");
    const t = setTimeout(async () => {
      const r = await saveNow();
      dirty.current = false;
      if (r.ok) setDoc(await r.json());
      setSaving(r.ok ? "saved" : "idle");
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [saveNow, isDraft]);

  // While out for signature, poll so the sender sees progress live.
  useEffect(() => {
    if (doc?.status !== "sent") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/documents/${id}`);
      if (r.ok) setDoc(await r.json());
    }, POLL_MS);
    return () => clearInterval(t);
  }, [doc?.status, id]);

  /* ---- signers ---- */

  function addSigner() {
    const s = { id: nanoid(8), name: "", email: "", color: SIGNER_COLORS[signers.length % SIGNER_COLORS.length] };
    setSigners([...signers, s]);
    setActiveSigner(s.id);
    setNewSignerId(s.id);
  }

  const updateSigner = (sid: string, patch: Partial<EditableSigner>) => setSigners(signers.map((s) => (s.id === sid ? { ...s, ...patch } : s)));

  function removeSigner(sid: string) {
    setSigners(signers.filter((s) => s.id !== sid));
    setFields(fields.filter((f) => f.signerId !== sid));
    if (activeSigner === sid) setActiveSigner(signers.find((s) => s.id !== sid)?.id ?? null);
  }

  /* ---- fields ---- */

  function placeField(page: number, p: { x: number; y: number }) {
    if (!tool || !isDraft) return setSelected(null);
    if (!activeSigner) return setNotice({ kind: "error", text: "Add a signer first, then place their fields." });
    const { w, h } = DEFAULT_FIELD_SIZE[tool];
    const field: Field = {
      id: nanoid(8),
      type: tool,
      signerId: activeSigner,
      page,
      x: clamp(p.x - w / 2, 0, 1 - w),
      y: clamp(p.y - h / 2, 0, 1 - h),
      width: w,
      height: h,
      required: true,
      source: "manual",
    };
    setFields([...fields, field]);
    setSelected(field.id);
  }

  const updateField = (next: Field) => setFields(fields.map((f) => (f.id === next.id ? next : f)));
  const deleteField = (fid: string) => setFields(fields.filter((f) => f.id !== fid));

  // Keyboard: Delete removes the selected field, Escape stops placing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTool(null);
      if (!selected || !isDraft || e.target instanceof HTMLInputElement) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        deleteField(selected);
        setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ---- server actions ---- */

  async function detectFields() {
    setDetecting(true);
    setNotice(null);
    await saveNow(); // the server should see the signer names typed so far
    const r = await fetch(`/api/documents/${id}/ai/detect`, { method: "POST" });
    const data = await r.json();
    setDetecting(false);
    if (!r.ok) return setNotice({ kind: "error", text: data.error });
    hydrate(data.doc);
    const plural = data.count === 1 ? "" : "s";
    setNotice({ kind: "success", text: `AI placed ${data.count} field${plural} for ${data.roles.join(", ")}. Check them, rename the signers, then send.` });
  }

  async function send() {
    setNotice(null);
    const r = await fetch(`/api/documents/${id}/send`, { method: "POST" });
    const data = await r.json();
    if (!r.ok) return setNotice({ kind: "error", text: data.error });
    hydrate(data);
    setNotice({ kind: "success", text: "Sent! Share each signer's private link below." });
  }

  return {
    doc, notFound, isDraft, saving, notice, detecting,
    title, setTitle,
    signers, activeSigner, setActiveSigner, newSignerId, addSigner, updateSigner, removeSigner,
    fields, tool, setTool, selected, setSelected, placeField, updateField, deleteField,
    detectFields, send,
  };
}
