import { Clock } from "lucide-react";
import { STAGE_COLOR, STAGE_LABEL, STATUS_LABEL, type Stage, type Status } from "../lib/stages";

export function StageDot({ stage, size = 8 }: { stage: Stage; size?: number }) {
  return (
    <span
      className="dot"
      style={{ background: STAGE_COLOR[stage], width: size, height: size }}
      aria-hidden
    />
  );
}

export function StageChip({ stage }: { stage: Stage }) {
  return (
    <span className="chip">
      <StageDot stage={stage} />
      {STAGE_LABEL[stage]}
    </span>
  );
}

export function StatusChip({ status }: { status: Status }) {
  return <span className={`badge status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function AlertBadge({ children }: { children: string }) {
  return (
    <span className="badge b-alert">
      <Clock size={12} aria-hidden className="ic" />
      {children}
    </span>
  );
}

export const LateBadge = () => <AlertBadge>Late</AlertBadge>;
export const OverdueBadge = () => <AlertBadge>Overdue</AlertBadge>;
