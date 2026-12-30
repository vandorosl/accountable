import { ArrowRight, History, Pencil, Trash2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { useSetDone } from "../api/hooks";
import type { ActivityItem, StageChangeItem, TimelineItem } from "../api/types";
import { date, dateTime } from "../lib/format";
import { STAGE_LABEL } from "../lib/stages";
import { ActivityDialog, TypeIcon } from "./activity";
import { OverdueBadge, StageDot } from "./Badges";
import { ConfirmDelete } from "./ConfirmDelete";
import { EmptyState } from "./EmptyState";
import { useToast } from "./Toasts";

export type TimelineContext = { kind: "contact" | "deal" | "organization"; id: number };

export function StageChangeText({ item }: { item: StageChangeItem }) {
  if (!item.from_stage) {
    return (
      <>
        Added in <StageDot stage={item.to_stage} size={7} />
        {STAGE_LABEL[item.to_stage]}
      </>
    );
  }
  return (
    <>
      Moved from <StageDot stage={item.from_stage} size={7} />
      {STAGE_LABEL[item.from_stage]} to <StageDot stage={item.to_stage} size={7} />
      {STAGE_LABEL[item.to_stage]}
    </>
  );
}

function Origin({ item, context }: { item: TimelineItem; context: TimelineContext }) {
  if (item.kind === "activity") {
    if (item.deal && !(context.kind === "deal" && context.id === item.deal.id)) {
      return (
        <span className="tl-origin">
          on deal <Link to={`/deals/${item.deal.id}`}>{item.deal.name}</Link>
        </span>
      );
    }
    if (item.contact && !(context.kind === "contact" && context.id === item.contact.id)) {
      return (
        <span className="tl-origin">
          with <Link to={`/contacts/${item.contact.id}`}>{item.contact.name}</Link>
        </span>
      );
    }
    return null;
  }
  if (item.deal && context.kind !== "deal") {
    return (
      <span className="tl-origin">
        on deal <Link to={`/deals/${item.deal.id}`}>{item.deal.name}</Link>
      </span>
    );
  }
  return null;
}

/** Tick a follow-up done or not done, from a timeline. */
export function FollowUp({ item }: { item: ActivityItem }) {
  const setDone = useSetDone();
  const toast = useToast();
  // Ticks at once; goes back if the save fails.
  const [done, setLocalDone] = useState(item.done);
  useEffect(() => setLocalDone(item.done), [item.done]);
  if (!item.follow_up_date) return null;
  const overdue = !done && item.follow_up_state === "overdue";
  return (
    <label className={`tl-follow ${overdue ? "alert-text" : ""} ${done ? "done" : ""}`}>
      <input
        type="checkbox"
        className="check"
        checked={done}
        onChange={(e) => {
          const next = e.target.checked;
          setLocalDone(next);
          setDone.mutate(
            { id: item.id, done: next },
            {
              onError: () => {
                setLocalDone(!next);
                toast("Couldn't save the follow-up. Check that Accountable is still running, then try again.", { tone: "error" });
              },
            },
          );
        }}
      />
      <span>
        Follow up {date(item.follow_up_date)}
        {done ? " · Done" : ""}
      </span>
      {overdue && <OverdueBadge />}
    </label>
  );
}

export function Timeline({
  items,
  context,
  emptyText,
  emptyAction,
}: {
  items: TimelineItem[];
  context: TimelineContext;
  emptyText: string;
  /** The button an empty timeline offers, to log the first activity (spec Q-3). */
  emptyAction?: ReactNode;
}) {
  const [editing, setEditing] = useState<ActivityItem | null>(null);
  const [deleting, setDeleting] = useState<ActivityItem | null>(null);

  if (items.length === 0) {
    return <EmptyState icon={History} text={emptyText} compact action={emptyAction} />;
  }
  return (
    <>
      <ol className="timeline" aria-label="Timeline, newest first">
        {items.map((item) =>
          item.kind === "stage_change" ? (
            <li key={`s${item.id}`} className="tl-item tl-stage">
              <span className="ti ti-stage">
                <ArrowRight size={14} aria-hidden />
              </span>
              <div className="tl-main">
                <div className="tl-text quiet">
                  <StageChangeText item={item} />
                </div>
                <div className="tl-meta muted">
                  {dateTime(item.at)} <Origin item={item} context={context} />
                </div>
              </div>
            </li>
          ) : (
            <li key={`a${item.id}`} className="tl-item">
              <TypeIcon type={item.type} />
              <div className="tl-main">
                <div className="tl-text">{item.description}</div>
                <div className="tl-meta muted">
                  {dateTime(item.at)} <Origin item={item} context={context} />
                </div>
                <FollowUp item={item} />
              </div>
              <div className="tl-actions">
                <button className="icon-btn" onClick={() => setEditing(item)} aria-label={`Edit activity: ${item.description}`}>
                  <Pencil size={14} aria-hidden />
                </button>
                <button className="icon-btn danger" onClick={() => setDeleting(item)} aria-label={`Delete activity: ${item.description}`}>
                  <Trash2 size={14} aria-hidden />
                </button>
              </div>
            </li>
          ),
        )}
      </ol>
      <ActivityDialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} record={editing} />
      {deleting && (
        <ConfirmDelete
          kind="activity"
          id={deleting.id}
          name={deleting.description}
          open
          onOpenChange={(o) => !o && setDeleting(null)}
        />
      )}
    </>
  );
}

/** For a contact's or deal's empty timeline: takes the person to the "Log activity" form above. */
export function LogFirstButton() {
  const focus = () => {
    const field = document.querySelector<HTMLTextAreaElement>('form[aria-label="Log activity"] textarea');
    field?.scrollIntoView({ block: "center" });
    field?.focus();
  };
  return (
    <button className="btn btn-secondary btn-sm" onClick={focus}>
      Log activity
    </button>
  );
}
