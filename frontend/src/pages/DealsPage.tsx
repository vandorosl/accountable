import { Handshake } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateBadge, StageChip } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { DealDialog } from "../components/forms";
import { PageHeader } from "../components/Layout";
import { LoadError, Loading } from "../components/Status";
import { date, money, percent } from "../lib/format";
import { STAGES, STAGE_LABEL } from "../lib/stages";

const stop = (e: React.MouseEvent) => e.stopPropagation();

export const dealColumns: Column<Deal>[] = [
  {
    id: "name",
    header: "Name",
    text: (d) => d.name,
    cell: (d) => (
      <span className="cell-name">
        <span className="cell-strong">{d.name}</span>
        {d.late && <LateBadge />}
      </span>
    ),
    width: "22%",
  },
  {
    id: "organization",
    header: "Organization",
    text: (d) => d.organization?.name ?? "",
    cell: (d) =>
      d.organization ? (
        <Link to={`/organizations/${d.organization.id}`} onClick={stop}>
          {d.organization.name}
        </Link>
      ) : (
        <span className="muted">No organization</span>
      ),
  },
  {
    id: "contact",
    header: "Main contact",
    text: (d) => d.main_contact?.name ?? "",
    cell: (d) =>
      d.main_contact ? (
        <Link to={`/contacts/${d.main_contact.id}`} onClick={stop}>
          {d.main_contact.name}
        </Link>
      ) : (
        <span className="muted">–</span>
      ),
  },
  { id: "stage", header: "Stage", text: (d) => STAGE_LABEL[d.stage], sort: (d) => STAGES.indexOf(d.stage), cell: (d) => <StageChip stage={d.stage} /> },
  { id: "value", header: "Value (USD)", text: (d) => money(d.value_cents), sort: (d) => d.value_cents, cell: (d) => <span className="mono">{money(d.value_cents)}</span>, align: "right" },
  { id: "probability", header: "Probability", text: (d) => percent(d.probability), sort: (d) => d.probability, cell: (d) => <span className="mono">{percent(d.probability)}</span>, align: "right" },
  {
    id: "expected",
    header: "Expected (USD)",
    text: (d) => money(d.expected_revenue_cents),
    sort: (d) => d.expected_revenue_cents,
    cell: (d) => <span className="mono">{money(d.expected_revenue_cents)}</span>,
    align: "right",
  },
  {
    id: "close",
    header: "Close date",
    // Search matches what's shown ("Mar 12, 2026"), or nothing when there's no date.
    text: (d) => (d.close_date ? date(d.close_date) : ""),
    sort: (d) => d.close_date,
    cell: (d) => <span className={`mono ${d.late ? "alert-text" : ""}`}>{date(d.close_date)}</span>,
    align: "right",
  },
];

export function DealsPage() {
  const query = useDeals();
  const navigate = useNavigate();
  const [editing, setEditing] = useState<Deal | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Deal | null>(null);

  return (
    <>
      <PageHeader title="Deals" sub="Potential sales, open and closed" />
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <LoadError error={query.error} retry={() => query.refetch()} />
      ) : (
        <DataTable
          rows={query.data}
          columns={dealColumns}
          noun={["deal", "deals"]}
          initialSort={[{ id: "name", desc: false }]}
          onOpen={(d) => navigate(`/deals/${d.id}`)}
          onEdit={(d) => setEditing(d)}
          onDelete={(d) => setDeleting(d)}
          onAdd={() => setEditing(null)}
          addLabel="Add deal"
          emptyIcon={Handshake}
          emptyText="No deals yet. Add the first sale you're working on."
        />
      )}
      <DealDialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} record={editing} />
      {deleting && <ConfirmDelete kind="deal" id={deleting.id} name={deleting.name} open onOpenChange={(o) => !o && setDeleting(null)} />}
    </>
  );
}
