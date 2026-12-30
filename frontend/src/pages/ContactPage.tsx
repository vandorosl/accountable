import { Handshake, User } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useContact } from "../api/hooks";
import { LogActivity } from "../components/activity";
import { LateBadge, StageChip, StatusChip } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ContactDialog, DealDialog } from "../components/forms";
import { AddButton, Details, LinkedList, Panel, RecordHeader } from "../components/Record";
import { LoadError, Loading } from "../components/Status";
import { LogFirstButton, Timeline } from "../components/Timeline";
import { money } from "../lib/format";

export function ContactPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useContact(id);
  const [dialog, setDialog] = useState<"edit" | "delete" | "deal" | null>(null);

  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError error={query.error} retry={() => query.refetch()} />;
  const contact = query.data;
  const close = (o: boolean) => !o && setDialog(null);

  return (
    <>
      <RecordHeader
        kicker={
          <>
            <User size={14} aria-hidden className="ic" /> Contact
          </>
        }
        title={contact.name}
        chips={
          <>
            <StatusChip status={contact.status} />
            {contact.job_title && <span className="chip">{contact.job_title}</span>}
            {contact.organization && (
              <Link className="chip chip-link" to={`/organizations/${contact.organization.id}`}>
                {contact.organization.name}
              </Link>
            )}
          </>
        }
        noun="contact"
        onEdit={() => setDialog("edit")}
        onDelete={() => setDialog("delete")}
      />
      <div className="record-grid">
        <div className="stack-col">
          <Panel title="Details">
            <Details
              rows={[
                ["Email", contact.email ? <a href={`mailto:${contact.email}`}>{contact.email}</a> : null],
                ["Phone", contact.phone ? <span className="mono">{contact.phone}</span> : null],
                ["Job title", contact.job_title],
                [
                  "Organization",
                  contact.organization ? (
                    <Link to={`/organizations/${contact.organization.id}`}>{contact.organization.name}</Link>
                  ) : (
                    <span className="muted">No organization</span>
                  ),
                ],
              ]}
            />
          </Panel>
          <Panel title="Deals as main contact" sub={contact.deals.length} action={<AddButton label="Add deal" onClick={() => setDialog("deal")} />}>
            <LinkedList
              icon={Handshake}
              empty="Not the main contact on any deal yet."
              items={contact.deals.map((d) => ({
                id: d.id,
                to: `/deals/${d.id}`,
                title: d.name,
                sub: (
                  <>
                    <span className="mono">{money(d.value_cents)}</span> {d.late && <LateBadge />}
                  </>
                ),
                right: <StageChip stage={d.stage} />,
              }))}
            />
          </Panel>
        </div>
        <Panel title="Timeline" sub={contact.timeline.length}>
          <LogActivity target={{ contact_id: contact.id }} />
          <Timeline items={contact.timeline} context={{ kind: "contact", id: contact.id }} emptyText="Nothing logged yet. Log the first call, email or note above." emptyAction={<LogFirstButton />} />
        </Panel>
      </div>
      <ContactDialog open={dialog === "edit"} onOpenChange={close} record={contact} />
      <DealDialog open={dialog === "deal"} onOpenChange={close} contactId={contact.id} organizationId={contact.organization?.id} />
      <ConfirmDelete kind="contact" id={contact.id} name={contact.name} open={dialog === "delete"} onOpenChange={close} onDeleted={() => navigate("/contacts")} />
    </>
  );
}
