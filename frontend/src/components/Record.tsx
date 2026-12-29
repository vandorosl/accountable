import { Pencil, Plus, Trash2, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { EmptyState } from "./EmptyState";

export function RecordHeader({
  kicker,
  title,
  chips,
  onEdit,
  onDelete,
  noun,
  extra,
}: {
  kicker: ReactNode;
  title: string;
  chips?: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
  noun: string;
  extra?: ReactNode;
}) {
  return (
    <header className="panel record-head">
      <div className="record-title">
        <div className="record-kicker muted">{kicker}</div>
        <h1>{title}</h1>
        {chips && <div className="record-chips">{chips}</div>}
      </div>
      <div className="actions">
        {extra}
        <button className="btn btn-secondary" onClick={onEdit}>
          <Pencil size={15} aria-hidden />
          Edit
        </button>
        <button className="btn btn-secondary btn-danger-text" onClick={onDelete}>
          <Trash2 size={15} aria-hidden />
          Delete {noun}
        </button>
      </div>
    </header>
  );
}

export function Details({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="details">
      {rows.map(([label, value]) => (
        <div key={label} className="detail">
          <dt className="muted">{label}</dt>
          <dd>{value ?? <span className="muted">–</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Panel({ title, sub, action, children }: { title: string; sub?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel" aria-label={title}>
      <div className="panel-head">
        <h2>
          {title}
          {sub !== undefined && <span className="panel-count">{sub}</span>}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button className="btn btn-sm btn-secondary" onClick={onClick}>
      <Plus size={14} aria-hidden />
      {label}
    </button>
  );
}

export interface LinkedItem {
  id: number;
  to: string;
  title: string;
  sub?: ReactNode;
  right?: ReactNode;
}

export function LinkedList({ items, empty, icon, action }: { items: LinkedItem[]; empty: string; icon: LucideIcon; action?: ReactNode }) {
  if (items.length === 0) return <EmptyState icon={icon} text={empty} compact action={action} />;
  return (
    <ul className="linked">
      {items.map((item) => (
        <li key={item.id}>
          <div className="linked-main">
            <Link to={item.to}>{item.title}</Link>
            {item.sub && <div className="linked-sub muted">{item.sub}</div>}
          </div>
          {item.right && <div className="linked-right">{item.right}</div>}
        </li>
      ))}
    </ul>
  );
}

export const Value = ({ children }: { children: ReactNode }) => <>{children}</>;
