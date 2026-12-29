import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** A screen with nothing on it still looks intentional, and invites the first record. */
export function EmptyState({
  icon: Icon,
  text,
  action,
  compact,
}: {
  icon: LucideIcon;
  text: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty ${compact ? "empty-compact" : ""}`}>
      <Icon size={compact ? 20 : 28} strokeWidth={1.5} aria-hidden className="empty-icon" />
      <p className="serif empty-text">{text}</p>
      {action}
    </div>
  );
}
