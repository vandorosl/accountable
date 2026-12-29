import { BellRing, Building2, Columns3, Handshake, LayoutDashboard, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Link, NavLink, Outlet } from "react-router";
import { useMeta } from "../api/hooks";
import { date, plural } from "../lib/format";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: Handshake },
  { to: "/pipeline", label: "Pipeline", icon: Columns3 },
];

export function Wordmark() {
  return (
    <div className="brand">
      <div className="wordmark">
        <span className="mark" aria-hidden>
          <svg viewBox="0 0 32 32" width="18" height="18">
            <path d="M7 22.5 13.5 9l4 8 2.5-4.5L25 22.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        Accountable
      </div>
      <div className="tagline">Sales, kept in order</div>
    </div>
  );
}

/** The sidebar's reminder card. Hidden when nothing is overdue. */
export function OverdueReminder({ count, oldest }: { count: number; oldest: string | null }) {
  if (count === 0) return null;
  return (
    <Link to="/" className="side-foot">
      <BellRing size={16} aria-hidden className="ic" />
      <span>
        <b>{plural(count, "follow-up")} overdue</b>
        {oldest && <>Oldest from {date(oldest)}</>}
      </span>
    </Link>
  );
}

export function Layout() {
  const meta = useMeta();
  return (
    <div className="app">
      <aside className="side">
        <Wordmark />
        <nav className="nav" aria-label="Sections">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? "on" : ""}`}>
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        {meta.data && <OverdueReminder count={meta.data.overdue.count} oldest={meta.data.overdue.oldest} />}
      </aside>
      <main className="main" id="main">
        <Outlet />
      </main>
    </div>
  );
}

export function PageHeader({ title, sub, actions, children }: { title: string; sub?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <div className="page-sub muted">{sub}</div>}
      </div>
      {children}
      {actions && <div className="actions">{actions}</div>}
    </header>
  );
}
