import type { FieldType } from "./types";

export const FIELD_LABELS: Record<FieldType, string> = {
  signature: "Signature",
  initials: "Initials",
  name: "Full name",
  date: "Date signed",
  text: "Text",
};

export const FIELD_ICONS: Record<FieldType, string> = {
  signature: "✍️",
  initials: "🔤",
  name: "👤",
  date: "📅",
  text: "📝",
};

/** Default size of a newly placed field, as a fraction of the page. */
export const DEFAULT_FIELD_SIZE: Record<FieldType, { w: number; h: number }> = {
  signature: { w: 0.3, h: 0.045 },
  initials: { w: 0.1, h: 0.035 },
  name: { w: 0.3, h: 0.026 },
  date: { w: 0.24, h: 0.026 },
  text: { w: 0.3, h: 0.026 },
};

export const isImageField = (type: FieldType) => type === "signature" || type === "initials";

export const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);
