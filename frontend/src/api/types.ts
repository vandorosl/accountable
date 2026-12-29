import type { Stage, Status } from "../lib/stages";

export type Ref = { id: number; name: string } | null;
export type ActivityType = "note" | "call" | "email";
export type FollowUpState = "overdue" | "upcoming" | "later" | null;

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: Status;
  organization: Ref;
}

export interface Deal {
  id: number;
  name: string;
  organization: Ref;
  main_contact: Ref;
  stage: Stage;
  position: number;
  value_cents: number;
  probability: number;
  expected_revenue_cents: number;
  close_date: string | null;
  late: boolean;
}

export interface ActivityItem {
  kind: "activity";
  id: number;
  type: ActivityType;
  description: string;
  at: string;
  follow_up_date: string | null;
  done: boolean;
  follow_up_state: FollowUpState;
  contact: Ref;
  deal: Ref;
}

export interface StageChangeItem {
  kind: "stage_change";
  id: number;
  from_stage: Stage | null;
  to_stage: Stage;
  at: string;
  deal: Ref;
}

export type TimelineItem = ActivityItem | StageChangeItem;

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
  timeline: TimelineItem[];
  delete_impact: { contacts: number; deals: number };
}

export interface ContactDetail extends Contact {
  deals: Deal[];
  timeline: TimelineItem[];
  delete_impact: { deals: number; activities: number };
}

export interface DealDetail extends Deal {
  timeline: TimelineItem[];
  delete_impact: { activities: number };
}

export interface Totals {
  count: number;
  value_cents: number;
  expected_revenue_cents: number;
}

export interface PipelineColumn extends Totals {
  stage: Stage;
  label: string;
  deals: Deal[];
}

export interface Pipeline {
  columns: PipelineColumn[];
  open: Totals;
}

export interface Dashboard {
  today: string;
  headline: {
    open_pipeline_cents: number;
    open_count: number;
    expected_revenue_cents: number;
    won_this_month_cents: number;
    won_this_month_count: number;
    win_rate: number | null;
    won_12: number;
    lost_12: number;
  };
  months: { month: string; won_cents: number; won_count: number; lost_cents: number; lost_count: number }[];
  pipeline_by_stage: (Totals & { stage: Stage; label: string })[];
  funnel: { stage: Stage; label: string; value_cents: number; count: number }[];
  follow_ups: ActivityItem[];
  follow_up_counts: { overdue: number; upcoming: number };
  recent_activity: TimelineItem[];
}

export interface Meta {
  today: string;
  stages: { id: Stage; label: string; probability: number; open: boolean }[];
  statuses: Status[];
  overdue: { count: number; oldest: string | null };
}
