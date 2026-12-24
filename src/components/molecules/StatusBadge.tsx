import { Badge, type BadgeTone } from "../atoms";
import type { DocumentStatus, RiskSeverity } from "@/lib/types";

const STATUS_TONE: Record<DocumentStatus, BadgeTone> = { draft: "neutral", sent: "warning", completed: "success" };
const SEVERITY_TONE: Record<RiskSeverity, BadgeTone> = { high: "danger", medium: "warning", low: "info" };

export const StatusBadge = ({ status }: { status: DocumentStatus }) => <Badge tone={STATUS_TONE[status]}>{status}</Badge>;

export const SeverityBadge = ({ severity }: { severity: RiskSeverity }) => <Badge tone={SEVERITY_TONE[severity]}>{severity}</Badge>;
