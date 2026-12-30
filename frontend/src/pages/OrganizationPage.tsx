import { Building2, Handshake, Users } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useOrganization } from "../api/hooks";
import { LateBadge, StageChip, StatusChip } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { ContactDialog, DealDialog, OrganizationDialog } from "../components/forms";
import { AddButton, Details, LinkedList, Panel, RecordHeader } from "../components/Record";
import { LoadError, Loading } from "../components/Status";
import { Timeline } from "../components/Timeline";
import { ActivityDialog } from "../components/activity";
import { money, websiteHref } from "../lib/format";

/** A website as a link, or as plain text when it isn't a web address. */
function Website({ website }: { website: string }) {
  const href = websiteHref(website);
  const label = website.replace(/^https?:\/\//i, "");
  return href ? (
    <a href={href} target="_blank" rel="noreferrer">
      {label}
    </a>
  ) : (
    <span>{label}</span>
  );
}

export function OrganizationPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const query = useOrganization(id);
  const [dialog, setDialog] = useState<"edit" | "delete" | "contact" | "deal" | "activity" | null>(null);

  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError error={query.error} retry={() => query.refetch()} />;
  const org = query.data;
  const close = (o: boolean) => !o && setDialog(null);

  return (
    <>
      <RecordHeader
        kicker={
          <>
            <Building2 size={14} aria-hidden className="ic" /> Organization
          </>
        }
        title={org.name}
        chips={
          <>
            {org.industry && <span className="chip">{org.industry}</span>}
            <span className="chip">{org.contacts.length === 1 ? "1 contact" : `${org.contacts.length} contacts`}</span>
            <span className="chip">{org.deals.length === 1 ? "1 deal" : `${org.deals.length} deals`}</span>
          </>
        }
        noun="organization"
        onEdit={() => setDialog("edit")}
        onDelete={() => setDialog("delete")}
      />
      <div className="record-grid">
        <div className="stack-col">
          <Panel title="Details">
            <Details
              rows={[
                ["Website", org.website ? <Website website={org.website} /> : null],
                ["Industry", org.industry],
                ["Notes", org.notes ? <span className="notes">{org.notes}</span> : null],
              ]}
            />
          </Panel>
          <Panel title="Contacts" sub={org.contacts.length} action={<AddButton label="Add contact" onClick={() => setDialog("contact")} />}>
            <LinkedList
              icon={Users}
              empty="No contacts here yet."
              items={org.contacts.map((c) => ({
                id: c.id,
                to: `/contacts/${c.id}`,
                title: c.name,
                sub: c.job_title,
                right: <StatusChip status={c.status} />,
              }))}
            />
          </Panel>
          <Panel title="Deals" sub={org.deals.length} action={<AddButton label="Add deal" onClick={() => setDialog("deal")} />}>
            <LinkedList
              icon={Handshake}
              empty="No deals with this organization yet."
              items={org.deals.map((d) => ({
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
        <Panel title="Timeline" sub={org.timeline.length}>
          <Timeline
            items={org.timeline}
            context={{ kind: "organization", id: org.id }}
            emptyText="Nothing has happened here yet. Activities on its contacts and deals will show up here."
            emptyAction={
              <button className="btn btn-secondary btn-sm" onClick={() => setDialog("activity")}>
                Log activity
              </button>
            }
          />
        </Panel>
      </div>
      <OrganizationDialog open={dialog === "edit"} onOpenChange={close} record={org} />
      <ContactDialog open={dialog === "contact"} onOpenChange={close} organizationId={org.id} />
      <DealDialog open={dialog === "deal"} onOpenChange={close} organizationId={org.id} />
      <ActivityDialog open={dialog === "activity"} onOpenChange={close} />
      <ConfirmDelete kind="organization" id={org.id} name={org.name} open={dialog === "delete"} onOpenChange={close} onDeleted={() => navigate("/organizations")} />
    </>
  );
}
