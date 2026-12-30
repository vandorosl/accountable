import { z } from "zod";

/** The same rules the backend applies, for instant feedback in forms (spec 3.5). */

const requiredName = (message: string) => z.string().trim().min(1, message);
const optionalText = z.string().trim().optional().or(z.literal(""));

export const organizationSchema = z.object({
  name: requiredName("Enter the organization's name."),
  website: optionalText,
  industry: optionalText,
  notes: optionalText,
});
export type OrganizationForm = z.infer<typeof organizationSchema>;

export const contactSchema = z.object({
  name: requiredName("Enter the contact's name."),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter an email address like name@company.com."),
  phone: optionalText,
  job_title: optionalText,
  organization_id: z.string(),
  status: z.enum(["lead", "qualified", "customer"]),
});
export type ContactForm = z.infer<typeof contactSchema>;

// Commas only between groups of three digits: "48,200" or "48200", not "1,2,3".
const money = /^\$?\s*-?(\d{1,3}(,\d{3})+|\d*)(\.\d{0,2})?$/;

export const dealSchema = z.object({
  name: requiredName("Enter the deal's name."),
  organization_id: z.string(),
  main_contact_id: z.string(),
  stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
  value: z
    .string()
    .trim()
    .min(1, "Enter the deal's value.")
    .refine((v) => money.test(v) && /\d/.test(v), "Enter an amount in dollars, like 48,200.")
    .refine((v) => !v.includes("-"), "The value can't be negative."),
  probability: z
    .string()
    .trim()
    .min(1, "Enter a probability from 0% to 100%.")
    .refine((v) => /^-?\d+$/.test(v), "Enter a whole percentage.")
    .refine((v) => Number(v) >= 0 && Number(v) <= 100, "Enter a probability from 0% to 100%."),
  close_date: z.string(),
});
export type DealForm = z.infer<typeof dealSchema>;

/** The add form needs an organization (spec R-3, Concern 7). */
export const newDealSchema = dealSchema.refine((v) => v.organization_id !== "", {
  path: ["organization_id"],
  message: "Choose an organization.",
});

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: requiredName("Describe what happened."),
  occurred_at: z.string().min(1, "Enter when it happened."),
  follow_up_date: z.string(),
});
export type ActivityForm = z.infer<typeof activitySchema>;
