import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, type FieldValues, type Path, type UseFormSetError } from "react-hook-form";
import { ApiError, failureMessage } from "../api/client";
import { useContacts, useCreate, useMeta, useOrganizations, useUpdate } from "../api/hooks";
import type { Contact, Deal, Organization } from "../api/types";
import { addDays, centsToDollars, dollarsToCents } from "../lib/format";
import {
  contactSchema,
  dealSchema,
  newDealSchema,
  organizationSchema,
  type ContactForm,
  type DealForm,
  type OrganizationForm,
} from "../lib/schemas";
import { DEFAULT_PROBABILITY, STAGES, STAGE_LABEL, STATUSES, STATUS_LABEL, type Stage } from "../lib/stages";
import { Dialog } from "./Dialog";
import { Field } from "./Field";
import { useToast } from "./Toasts";

const blankToNull = (v: string | undefined) => (v && v.trim() ? v.trim() : null);
const idOrNull = (v: string) => (v ? Number(v) : null);

/**
 * Put server field errors next to their fields. Returns the message to show at the foot of the
 * form when the problem isn't about one field (server down, unexpected error).
 */
export function useSaveErrors<T extends FieldValues>(setError: UseFormSetError<T>, fieldMap: Record<string, string> = {}) {
  const [formError, setFormError] = useState<string | null>(null);
  const toast = useToast();
  const handle = (error: unknown, what: string) => {
    if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
      for (const [field, message] of Object.entries(error.fields)) {
        setError((fieldMap[field] ?? field) as Path<T>, { type: "server", message }, { shouldFocus: true });
      }
      setFormError(null);
      return;
    }
    const message = failureMessage(what, error);
    setFormError(message);
    toast(message, { tone: "error" });
  };
  return { formError, setFormError, handle };
}

function FormFooter({ saving, formError, onCancel, label }: { saving: boolean; formError: string | null; onCancel: () => void; label: string }) {
  return (
    <>
      {formError && (
        <div className="form-error" role="alert">
          <CircleAlert size={16} aria-hidden className="ic" />
          {formError}
        </div>
      )}
      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : label}
        </button>
      </div>
    </>
  );
}

interface DialogProps<T> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  record?: T | null;
  onSaved?: (saved: T) => void;
}

// Organizations

export function OrganizationDialog({ open, onOpenChange, record, onSaved }: DialogProps<Organization>) {
  const toast = useToast();
  const create = useCreate<Organization>("organization");
  const update = useUpdate<Organization>("organization");
  const form = useForm<OrganizationForm>({ resolver: zodResolver(organizationSchema), mode: "onTouched" });
  const { formError, setFormError, handle } = useSaveErrors(form.setError);
  const { errors } = form.formState;

  useEffect(() => {
    if (open) {
      setFormError(null);
      form.reset({
        name: record?.name ?? "",
        website: record?.website ?? "",
        industry: record?.industry ?? "",
        notes: record?.notes ?? "",
      });
    }
  }, [open, record]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = form.handleSubmit((v) => {
    const body = { name: v.name, website: blankToNull(v.website), industry: blankToNull(v.industry), notes: blankToNull(v.notes) };
    const options = {
      onSuccess: (saved: Organization) => {
        toast("Organization saved");
        onOpenChange(false);
        onSaved?.(saved);
      },
      onError: (e: unknown) => handle(e, "the organization"),
    };
    if (record) update.mutate({ id: record.id, body }, options);
    else create.mutate(body, options);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={record ? "Edit organization" : "Add organization"}>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Name" error={errors.name?.message}>
          <input className="input" autoComplete="off" {...form.register("name")} />
        </Field>
        <div className="form-row">
          <Field label="Website" optional error={errors.website?.message}>
            <input className="input" placeholder="https://" {...form.register("website")} />
          </Field>
          <Field label="Industry" optional error={errors.industry?.message}>
            <input className="input" {...form.register("industry")} />
          </Field>
        </div>
        <Field label="Notes" optional error={errors.notes?.message}>
          <textarea className="input" rows={3} {...form.register("notes")} />
        </Field>
        <FormFooter saving={create.isPending || update.isPending} formError={formError} onCancel={() => onOpenChange(false)} label={record ? "Save changes" : "Add organization"} />
      </form>
    </Dialog>
  );
}

// Contacts

export function ContactDialog({
  open,
  onOpenChange,
  record,
  onSaved,
  organizationId,
}: DialogProps<Contact> & { organizationId?: number }) {
  const toast = useToast();
  const orgs = useOrganizations();
  const create = useCreate<Contact>("contact");
  const update = useUpdate<Contact>("contact");
  const form = useForm<ContactForm>({ resolver: zodResolver(contactSchema), mode: "onTouched" });
  const { formError, setFormError, handle } = useSaveErrors(form.setError);
  const { errors } = form.formState;

  useEffect(() => {
    if (open) {
      setFormError(null);
      form.reset({
        name: record?.name ?? "",
        email: record?.email ?? "",
        phone: record?.phone ?? "",
        job_title: record?.job_title ?? "",
        organization_id: String(record?.organization?.id ?? organizationId ?? ""),
        status: record?.status ?? "lead",
      });
    }
  }, [open, record]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = form.handleSubmit((v) => {
    const body = {
      name: v.name,
      email: blankToNull(v.email),
      phone: blankToNull(v.phone),
      job_title: blankToNull(v.job_title),
      organization_id: idOrNull(v.organization_id),
      status: v.status,
    };
    const options = {
      onSuccess: (saved: Contact) => {
        toast("Contact saved");
        onOpenChange(false);
        onSaved?.(saved);
      },
      onError: (e: unknown) => handle(e, "the contact"),
    };
    if (record) update.mutate({ id: record.id, body }, options);
    else create.mutate(body, options);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={record ? "Edit contact" : "Add contact"}>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Name" error={errors.name?.message}>
          <input className="input" autoComplete="off" {...form.register("name")} />
        </Field>
        <div className="form-row">
          <Field label="Email" optional error={errors.email?.message}>
            <input className="input" type="email" autoComplete="off" {...form.register("email")} />
          </Field>
          <Field label="Phone" optional error={errors.phone?.message}>
            <input className="input" type="tel" {...form.register("phone")} />
          </Field>
        </div>
        <div className="form-row">
          <Field label="Job title" optional error={errors.job_title?.message}>
            <input className="input" {...form.register("job_title")} />
          </Field>
          <Field label="Status" error={errors.status?.message}>
            <select className="input" {...form.register("status")}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Organization" optional error={errors.organization_id?.message}>
          <select className="input" {...form.register("organization_id")}>
            <option value="">No organization</option>
            {(orgs.data ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        </Field>
        <FormFooter saving={create.isPending || update.isPending} formError={formError} onCancel={() => onOpenChange(false)} label={record ? "Save changes" : "Add contact"} />
      </form>
    </Dialog>
  );
}

// Deals

export function DealDialog({
  open,
  onOpenChange,
  record,
  onSaved,
  stage,
  organizationId,
  contactId,
}: DialogProps<Deal> & { stage?: Stage; organizationId?: number; contactId?: number }) {
  const toast = useToast();
  const meta = useMeta();
  const orgs = useOrganizations();
  const contacts = useContacts();
  const create = useCreate<Deal>("deal");
  const update = useUpdate<Deal>("deal");
  const needsOrg = !record || record.organization !== null;
  const form = useForm<DealForm>({ resolver: zodResolver(needsOrg ? newDealSchema : dealSchema), mode: "onTouched" });
  const { formError, setFormError, handle } = useSaveErrors(form.setError, { value_cents: "value" });
  const { errors } = form.formState;
  const today = meta.data?.today ?? new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (open) {
      setFormError(null);
      const initialStage = record?.stage ?? stage ?? "new";
      form.reset({
        name: record?.name ?? "",
        organization_id: String(record?.organization?.id ?? organizationId ?? ""),
        main_contact_id: String(record?.main_contact?.id ?? contactId ?? ""),
        stage: initialStage,
        value: record ? centsToDollars(record.value_cents) : "",
        probability: String(record?.probability ?? DEFAULT_PROBABILITY[initialStage]),
        close_date: record ? (record.close_date ?? "") : addDays(today, 30),
      });
    }
  }, [open, record]); // eslint-disable-line react-hooks/exhaustive-deps

  // A new stage brings its usual probability; it can still be typed over (spec R-6).
  const stageField = form.register("stage");
  const onStageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    void stageField.onChange(e);
    form.setValue("probability", String(DEFAULT_PROBABILITY[e.target.value as Stage]), { shouldValidate: true });
  };

  const orgId = form.watch("organization_id");
  const contactOptions = (contacts.data ?? []).slice().sort((a, b) => {
    // Contacts at the chosen organization first.
    const aa = String(a.organization?.id ?? "") === orgId ? 0 : 1;
    const bb = String(b.organization?.id ?? "") === orgId ? 0 : 1;
    return aa - bb || a.name.localeCompare(b.name);
  });

  const submit = form.handleSubmit((v) => {
    const body: Record<string, unknown> = {
      name: v.name,
      organization_id: idOrNull(v.organization_id),
      main_contact_id: idOrNull(v.main_contact_id),
      stage: v.stage,
      value_cents: dollarsToCents(v.value),
      probability: Number(v.probability),
      close_date: v.close_date || null,
    };
    const options = {
      onSuccess: (saved: Deal) => {
        toast("Deal saved");
        onOpenChange(false);
        onSaved?.(saved);
      },
      onError: (e: unknown) => handle(e, "the deal"),
    };
    if (record) update.mutate({ id: record.id, body }, options);
    else create.mutate(body, options);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={record ? "Edit deal" : "Add deal"} width={560}>
      <form onSubmit={submit} noValidate className="form">
        <Field label="Name" error={errors.name?.message}>
          <input className="input" autoComplete="off" {...form.register("name")} />
        </Field>
        <div className="form-row">
          <Field label="Organization" optional={!needsOrg} error={errors.organization_id?.message}>
            <select className="input" {...form.register("organization_id")}>
              <option value="">{needsOrg ? "Choose an organization" : "No organization"}</option>
              {(orgs.data ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Main contact" optional error={errors.main_contact_id?.message}>
            <select className="input" {...form.register("main_contact_id")}>
              <option value="">No main contact</option>
              {contactOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.organization ? ` (${c.organization.name})` : ""}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="form-row three">
          <Field label="Stage" error={errors.stage?.message}>
            <select className="input" {...stageField} onChange={onStageChange}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABEL[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Value (USD)" error={errors.value?.message}>
            <input className="input mono" inputMode="decimal" placeholder="48,200" {...form.register("value")} />
          </Field>
          <Field label="Probability (%)" error={errors.probability?.message}>
            <input className="input mono" inputMode="numeric" {...form.register("probability")} />
          </Field>
        </div>
        <Field label="Close date" optional error={errors.close_date?.message} hint="Expected, or actual once won or lost.">
          <input className="input" type="date" {...form.register("close_date")} />
        </Field>
        <FormFooter saving={create.isPending || update.isPending} formError={formError} onCancel={() => onOpenChange(false)} label={record ? "Save changes" : "Add deal"} />
      </form>
    </Dialog>
  );
}
