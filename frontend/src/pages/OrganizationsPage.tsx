import { Building2 } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { OrganizationDialog } from "../components/forms";
import { PageHeader } from "../components/Layout";
import { LoadError, Loading } from "../components/Status";

const columns: Column<Organization>[] = [
  { id: "name", header: "Name", text: (o) => o.name, cell: (o) => <span className="cell-strong">{o.name}</span>, width: "28%" },
  { id: "industry", header: "Industry", text: (o) => o.industry ?? "", cell: (o) => o.industry ?? <span className="muted">–</span> },
  {
    id: "website",
    header: "Website",
    text: (o) => o.website ?? "",
    cell: (o) => (o.website ? <span className="muted">{o.website.replace(/^https?:\/\/(www\.)?/, "")}</span> : <span className="muted">–</span>),
  },
  { id: "contacts", header: "Contacts", sort: (o) => o.contact_count, cell: (o) => <span className="mono">{o.contact_count}</span>, align: "right" },
  { id: "deals", header: "Open deals", sort: (o) => o.open_deal_count, cell: (o) => <span className="mono">{o.open_deal_count}</span>, align: "right" },
];

export function OrganizationsPage() {
  const query = useOrganizations();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Organization | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Organization | null>(null);

  return (
    <>
      <PageHeader title="Organizations" sub="The companies you do business with" />
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <LoadError error={query.error} retry={() => query.refetch()} />
      ) : (
        <DataTable
          rows={query.data}
          columns={columns}
          noun={["organization", "organizations"]}
          initialSort={[{ id: "name", desc: false }]}
          onOpen={(o) => navigate(`/organizations/${o.id}`)}
          onEdit={(o) => setEditing(o)}
          onDelete={(o) => setDeleting(o)}
          onAdd={() => setEditing(null)}
          addLabel="Add organization"
          emptyIcon={Building2}
          emptyText="No organizations yet. Add the first company you work with."
        />
      )}
      <OrganizationDialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} record={editing} />
      {deleting && (
        <ConfirmDelete kind="organization" id={deleting.id} name={deleting.name} open onOpenChange={(o) => !o && setDeleting(null)} />
      )}
    </>
  );
}
