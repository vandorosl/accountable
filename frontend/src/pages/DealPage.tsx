import { Handshake } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { failureMessage } from "../api/client";
import { useDeal, useUpdate } from "../api/hooks";
import type { Deal } from "../api/types";
import { LogActivity } from "../components/activity";
import { LateBadge, StageDot } from "../components/Badges";
import { ConfirmDelete } from "../components/ConfirmDelete";
import { DealDialog } from "../components/forms";
import { Details, Panel, RecordHeader } from "../components/Record";
import { LoadError, Loading } from "../components/Status";
import { LogFirstButton, Timeline } from "../components/Timeline";
import { useToast } from "../components/Toasts";
import { date, money, percent } from "../lib/format";
import { STAGES, STAGE_LABEL, type Stage } from "../lib/stages";

export function DealPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const toast = useToast();
  const query = useDeal(id);
  const update = useUpdate<Deal>("deal");
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);

  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError error={query.error} retry={() => query.refetch()} />;
  const deal = query.data;
  const close = (o: boolean) => !o && setDialog(null);

  const changeStage = (stage: Stage) =>
    // mutateAsync: per-call callbacks of mutate() run only for the latest call.
    update.mutateAsync({ id: deal.id, body: { stage } }).then(
      () => toast(`Moved to ${STAGE_LABEL[stage]}`),
      (e: unknown) => toast(failureMessage("the stage", e), { tone: "error" }),
    );

  return (
    <>
      <RecordHeader
        kicker={
          <>
            <Handshake size={14} aria-hidden className="ic" /> Deal
          </>
        }
        title={deal.name}
        chips={
          <>
            <span className="chip mono">{money(deal.value_cents)}</span>
            <span className="chip mono">{percent(deal.probability)}</span>
            {deal.late && <LateBadge />}
          </>
        }
        extra={
          <label className="stage-select">
            <StageDot stage={deal.stage} />
            <span className="sr-only">Stage</span>
            <select value={deal.stage} onChange={(e) => changeStage(e.target.value as Stage)} disabled={update.isPending} aria-label="Stage">
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        }
        noun="deal"
        onEdit={() => setDialog("edit")}
        onDelete={() => setDialog("delete")}
      />
      <div className="record-grid">
        <div className="stack-col">
          <Panel title="Details">
            <Details
              rows={[
                ["Organization", deal.organization ? <Link to={`/organizations/${deal.organization.id}`}>{deal.organization.name}</Link> : <span className="muted">No organization</span>],
                ["Main contact", deal.main_contact ? <Link to={`/contacts/${deal.main_contact.id}`}>{deal.main_contact.name}</Link> : <span className="muted">No main contact</span>],
                ["Stage", STAGE_LABEL[deal.stage]],
                ["Value (USD)", <span className="mono">{money(deal.value_cents)}</span>],
                ["Probability of close", <span className="mono">{percent(deal.probability)}</span>],
                ["Expected revenue (USD)", <span className="mono">{money(deal.expected_revenue_cents)}</span>],
                [
                  deal.stage === "won" || deal.stage === "lost" ? "Close date" : "Expected close date",
                  <span className={`mono ${deal.late ? "alert-text" : ""}`}>
                    {date(deal.close_date)} {deal.late && <LateBadge />}
                  </span>,
                ],
              ]}
            />
          </Panel>
        </div>
        <Panel title="Timeline" sub={deal.timeline.length}>
          <LogActivity target={{ deal_id: deal.id }} />
          <Timeline items={deal.timeline} context={{ kind: "deal", id: deal.id }} emptyText="Nothing logged yet. Log the first call, email or note above." emptyAction={<LogFirstButton />} />
        </Panel>
      </div>
      <DealDialog open={dialog === "edit"} onOpenChange={close} record={deal} />
      <ConfirmDelete kind="deal" id={deal.id} name={deal.name} open={dialog === "delete"} onOpenChange={close} onDeleted={() => navigate("/deals")} />
    </>
  );
}
