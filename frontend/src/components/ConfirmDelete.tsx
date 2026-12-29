import { useContact, useDeal, useDelete, useOrganization, type RecordKind } from "../api/hooks";
import { plural } from "../lib/format";
import { Dialog } from "./Dialog";
import { useToast } from "./Toasts";

type Kind = Exclude<RecordKind, "activity">;

/** What deleting does to linked records, with numbers (spec S-12). */
export function deleteImpactText(kind: Kind | "activity", impact: Record<string, number> | undefined): string {
  if (kind === "activity") return "This can't be undone.";
  if (!impact) return "Checking linked records…";
  if (kind === "organization") {
    const { contacts = 0, deals = 0 } = impact;
    if (!contacts && !deals) return "It has no contacts or deals. This can't be undone.";
    return `Its ${plural(contacts, "contact")} and ${plural(deals, "deal")} will be kept, with no organization.`;
  }
  if (kind === "contact") {
    const { deals = 0, activities = 0 } = impact;
    const parts = [];
    if (deals) parts.push(`The ${plural(deals, "deal")} it's the main contact of will be kept, with no main contact.`);
    parts.push(activities ? `Its ${plural(activities, "activity", "activities")} will be deleted.` : "It has no activities.");
    return parts.join(" ");
  }
  const { activities = 0 } = impact;
  return activities
    ? `Its ${plural(activities, "activity", "activities")} and its stage history will be deleted.`
    : "Its stage history will be deleted.";
}

const NOUN: Record<Kind | "activity", string> = {
  organization: "organization",
  contact: "contact",
  deal: "deal",
  activity: "activity",
};

interface Props {
  kind: Kind | "activity";
  id: number;
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted?: () => void;
}

export function ConfirmDelete({ kind, id, name, open, onOpenChange, onDeleted }: Props) {
  const toast = useToast();
  const org = useOrganization(id, open && kind === "organization");
  const contact = useContact(id, open && kind === "contact");
  const deal = useDeal(id, open && kind === "deal");
  const impact = (kind === "organization" ? org : kind === "contact" ? contact : deal).data?.delete_impact as
    | Record<string, number>
    | undefined;
  const remove = useDelete(kind);
  const noun = NOUN[kind];
  const title = `Delete ${noun}?`;

  const confirm = () =>
    remove.mutate(id, {
      onSuccess: () => {
        onOpenChange(false);
        toast(`${noun[0].toUpperCase()}${noun.slice(1)} deleted`);
        onDeleted?.();
      },
      onError: () =>
        toast(`Couldn't delete the ${noun}. Check that Accountable is still running, then try again.`, {
          tone: "error",
        }),
    });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} width={460} role="alertdialog">
      <div className="confirm-body">
        <p>
          <strong>{name}</strong> will be deleted.
        </p>
        <p className="muted">{deleteImpactText(kind, impact)}</p>
      </div>
      <div className="dialog-actions">
        <button className="btn btn-secondary" onClick={() => onOpenChange(false)}>
          Cancel
        </button>
        <button className="btn btn-danger" onClick={confirm} disabled={remove.isPending}>
          {remove.isPending ? "Deleting…" : `Delete ${noun}`}
        </button>
      </div>
    </Dialog>
  );
}
