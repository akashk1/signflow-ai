export type FieldType = "signature" | "initials" | "date" | "name" | "text";

export const FIELD_TYPES: FieldType[] = ["signature", "initials", "name", "date", "text"];

/** Position is normalized to the page (0–1) with a top-left origin, so it is independent of zoom. */
export interface Field {
  id: string;
  type: FieldType;
  signerId: string;
  page: number; // 1-based
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
  required: boolean;
  value?: string; // PNG data URL for signature/initials, text otherwise
  source?: "manual" | "ai";
}

export type SignerStatus = "pending" | "viewed" | "signed";

export interface Signer {
  id: string;
  name: string;
  email: string;
  order: number;
  token: string;
  status: SignerStatus;
  signedAt?: string;
  /** When the signing invite was emailed, if it was. */
  invitedAt?: string;
  color: string;
}

export type DocumentStatus = "draft" | "sent" | "completed";

export interface AuditEvent {
  at: string;
  action: "created" | "fields_detected" | "sent" | "emailed" | "email_failed" | "viewed" | "signed" | "completed";
  actor: string;
  detail?: string;
}

export type RiskSeverity = "low" | "medium" | "high";

export interface DocumentInsights {
  summary: string;
  documentType: string;
  parties: string[];
  keyPoints: { label: string; value: string }[];
  risks: { title: string; severity: RiskSeverity; explanation: string; quote: string; page: number }[];
  generatedAt: string;
}

export interface SignDocument {
  id: string;
  title: string;
  fileName: string;
  pageCount: number;
  status: DocumentStatus;
  createdAt: string;
  updatedAt: string;
  originalHash: string;
  signedHash?: string;
  signers: Signer[];
  fields: Field[];
  insights?: DocumentInsights;
  audit: AuditEvent[];
  /** Set on documents made by a public-demo visitor (DEMO_MODE); only that visitor and the owner see them. */
  workspaceId?: string;
}

export const SIGNER_COLORS = ["#4f46e5", "#0891b2", "#db2777", "#ea580c", "#16a34a", "#7c3aed"];
