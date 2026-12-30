import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, MessageSquareText, Phone, type LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ApiError } from "../api/client";
import { useContacts, useCreate, useDeals, useMeta, useUpdate } from "../api/hooks";
import type { ActivityItem, ActivityType } from "../api/types";
import { localToday } from "../lib/format";
import { activitySchema, type ActivityForm } from "../lib/schemas";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { useSaveErrors } from "./forms";
import { useToast } from "./Toasts";

export const ACTIVITY_ICON: Record<ActivityType, LucideIcon> = { call: Phone, email: Mail, note: MessageSquareText };
export const ACTIVITY_LABEL: Record<ActivityType, string> = { call: "Call", email: "Email", note: "Note" };
const TYPES: ActivityType[] = ["note", "call", "email"];

export function TypeIcon({ type, size = 14 }: { type: ActivityType; size?: number }) {
  const Icon = ACTIVITY_ICON[type];
  return (
    <span className={`ti ti-${type}`} title={ACTIVITY_LABEL[type]}>
      <Icon size={size} aria-hidden />
      <span className="sr-only">{ACTIVITY_LABEL[type]}</span>
    </span>
  );
}

function useNowLocal() {
  const meta = useMeta();
  return () => {
    const day = meta.data?.today ?? localToday();
    const now = new Date();
    return `${day}T${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  };
}

export type Target = { contact_id: number } | { deal_id: number };

function ActivityFields({
  form,
  idPrefix,
}: {
  form: ReturnType<typeof useForm<ActivityForm>>;
  idPrefix: string;
}) {
  const { errors } = form.formState;
  const type = form.watch("type");
  return (
    <>
      <fieldset className="type-choice">
        <legend className="field-label">Type</legend>
        {TYPES.map((t) => {
          const Icon = ACTIVITY_ICON[t];
          return (
            <label key={t} className={`type-option ${type === t ? "on" : ""}`}>
              <input type="radio" value={t} name={`${idPrefix}-type`} onChange={() => form.setValue("type", t)} checked={type === t} />
              <Icon size={15} aria-hidden />
              {ACTIVITY_LABEL[t]}
            </label>
          );
        })}
      </fieldset>
      <Field label="Description" error={errors.description?.message}>
        <textarea className="input" rows={2} placeholder="What happened, or what needs doing" {...form.register("description")} />
      </Field>
      <div className="form-row">
        <Field label="When" error={errors.occurred_at?.message}>
          <input className="input" type="datetime-local" {...form.register("occurred_at")} />
        </Field>
        <Field label="Follow-up date" optional error={errors.follow_up_date?.message}>
          <input className="input" type="date" {...form.register("follow_up_date")} />
        </Field>
      </div>
    </>
  );
}

/** "Log activity" at the top of a contact's or deal's timeline (spec 4.7). */
export function LogActivity({ target }: { target: Target }) {
  const toast = useToast();
  const nowLocal = useNowLocal();
  const create = useCreate<ActivityItem>("activity");
  const blank = () => ({ type: "note" as const, description: "", occurred_at: nowLocal(), follow_up_date: "" });
  const form = useForm<ActivityForm>({ resolver: zodResolver(activitySchema), mode: "onTouched", defaultValues: blank() });
  const { formError, setFormError, handle } = useSaveErrors(form);

  const submit = form.handleSubmit((v) => {
    create.mutate(
      { ...target, type: v.type, description: v.description, occurred_at: v.occurred_at, follow_up_date: v.follow_up_date || null },
      {
        onSuccess: () => {
          toast("Activity logged");
          setFormError(null);
          form.reset(blank());
        },
        onError: (e) => handle(e, "the activity"),
      },
    );
  });

  return (
    <form className="log-activity" onSubmit={submit} noValidate aria-label="Log activity">
      <h3 className="log-title">Log activity</h3>
      <ActivityFields form={form} idPrefix="log" />
      {formError && (
        <div className="form-error" role="alert">
          {formError}
        </div>
      )}
      <div className="log-actions">
        <button type="submit" className="btn btn-primary" disabled={create.isPending}>
          {create.isPending ? "Saving…" : "Log activity"}
        </button>
      </div>
    </form>
  );
}

/** Edit an activity, or log one from a page that isn't a contact or deal (the dashboard). */
export function ActivityDialog({
  open,
  onOpenChange,
  record,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record?: ActivityItem | null;
}) {
  const toast = useToast();
  const nowLocal = useNowLocal();
  const contacts = useContacts();
  const deals = useDeals();
  const create = useCreate<ActivityItem>("activity");
  const update = useUpdate<ActivityItem>("activity");
  const form = useForm<ActivityForm>({ resolver: zodResolver(activitySchema), mode: "onTouched" });
  const { formError, setFormError, handle } = useSaveErrors(form);
  const [target, setTarget] = useState("");
  const [targetError, setTargetError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setFormError(null);
      setTargetError(null);
      setTarget("");
      form.reset({
        type: record?.type ?? "note",
        description: record?.description ?? "",
        occurred_at: record ? record.at.slice(0, 16) : nowLocal(),
        follow_up_date: record?.follow_up_date ?? "",
      });
    }
  }, [open, record]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = form.handleSubmit((v) => {
    const body = { type: v.type, description: v.description, occurred_at: v.occurred_at, follow_up_date: v.follow_up_date || null };
    const options = {
      onSuccess: () => {
        toast(record ? "Activity saved" : "Activity logged");
        onOpenChange(false);
      },
      onError: (e: unknown) => {
        // The contact or deal picked under "On" was deleted meanwhile: say so there too.
        const gone = e instanceof ApiError ? (e.fields.deal_id ?? e.fields.contact_id) : undefined;
        if (!record && gone) setTargetError(gone);
        handle(e, "the activity");
      },
    };
    if (record) {
      update.mutate({ id: record.id, body }, options);
      return;
    }
    if (!target) {
      setTargetError("Choose a contact or deal.");
      return;
    }
    const [kind, id] = target.split(":");
    create.mutate({ ...body, [kind === "c" ? "contact_id" : "deal_id"]: Number(id) }, options);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={record ? "Edit activity" : "Log activity"}>
      <form onSubmit={submit} noValidate className="form">
        {!record && (
          <Field label="On" error={targetError ?? undefined}>
            <select
              className="input"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                setTargetError(null);
              }}
            >
              <option value="">Choose a contact or deal</option>
              <optgroup label="Deals">
                {(deals.data ?? []).slice().sort((a, b) => a.name.localeCompare(b.name)).map((d) => (
                  <option key={`d${d.id}`} value={`d:${d.id}`}>
                    {d.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Contacts">
                {(contacts.data ?? []).map((c) => (
                  <option key={`c${c.id}`} value={`c:${c.id}`}>
                    {c.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </Field>
        )}
        <ActivityFields form={form} idPrefix="dlg" />
        {formError && (
          <div className="form-error" role="alert">
            {formError}
          </div>
        )}
        <div className="dialog-actions">
          <button type="button" className="btn btn-secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={create.isPending || update.isPending}>
            {record ? "Save changes" : "Log activity"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
