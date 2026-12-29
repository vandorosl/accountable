import { Users } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useContacts } from "../api/hooks";
import type { Contact } from "../api/types";
import { StatusChip } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { ContactDialog } from "../components/forms";
import { PageHeader } from "../components/Layout";
import { LoadError, Loading } from "../components/Status";
import { STATUSES, STATUS_LABEL, type Status } from "../lib/stages";

const columns: Column<Contact>[] = [
  { id: "name", header: "Name", text: (c) => c.name, cell: (c) => <span className="cell-strong">{c.name}</span>, width: "20%" },
  {
    id: "organization",
    header: "Organization",
    text: (c) => c.organization?.name ?? "",
    cell: (c) =>
      c.organization ? (
        <Link to={`/organizations/${c.organization.id}`} onClick={(e) => e.stopPropagation()}>
          {c.organization.name}
        </Link>
      ) : (
        <span className="muted">No organization</span>
      ),
  },
  { id: "job_title", header: "Job title", text: (c) => c.job_title ?? "", cell: (c) => c.job_title ?? <span className="muted">–</span> },
  { id: "email", header: "Email", text: (c) => c.email ?? "", cell: (c) => c.email ?? <span className="muted">–</span> },
  { id: "phone", header: "Phone", text: (c) => c.phone ?? "", cell: (c) => (c.phone ? <span className="mono">{c.phone}</span> : <span className="muted">–</span>) },
  {
    id: "status",
    header: "Status",
    text: (c) => STATUS_LABEL[c.status],
    sort: (c) => STATUSES.indexOf(c.status),
    cell: (c) => <StatusChip status={c.status} />,
  },
];

export function ContactsPage() {
  const query = useContacts();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") as Status | null) ?? null;
  const [editing, setEditing] = useState<Contact | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Contact | null>(null);

  const rows = (query.data ?? []).filter((c) => !status || c.status === status);
  const counts = Object.fromEntries(STATUSES.map((s) => [s, (query.data ?? []).filter((c) => c.status === s).length]));

  const filters = (
    <div className="filter-chips" role="group" aria-label="Filter by status">
      {[null, ...STATUSES].map((s) => (
        <button
          key={s ?? "all"}
          className={`fchip ${status === s ? "on" : ""}`}
          aria-pressed={status === s}
          onClick={() => setParams(s ? { status: s } : {}, { replace: true })}
        >
          {s ? STATUS_LABEL[s] : "All"}
          <span className="fchip-count">{s ? counts[s] : (query.data ?? []).length}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <PageHeader title="Contacts" sub="Leads, qualified contacts and customers" />
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <LoadError error={query.error} retry={() => query.refetch()} />
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          noun={status ? [STATUS_LABEL[status].toLowerCase(), `${STATUS_LABEL[status].toLowerCase()} contacts`] : ["contact", "contacts"]}
          initialSort={[{ id: "name", desc: false }]}
          filters={filters}
          onOpen={(c) => navigate(`/contacts/${c.id}`)}
          onEdit={(c) => setEditing(c)}
          onDelete={(c) => setDeleting(c)}
          onAdd={() => setEditing(null)}
          addLabel="Add contact"
          emptyIcon={Users}
          emptyText={status ? `No contacts with the ${STATUS_LABEL[status].toLowerCase()} status.` : "No contacts yet. Add the first person you deal with."}
        />
      )}
      <ContactDialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} record={editing} />
      {deleting && <ConfirmDelete kind="contact" id={deleting.id} name={deleting.name} open onOpenChange={(o) => !o && setDeleting(null)} />}
    </>
  );
}
