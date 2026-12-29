export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];
export const REACH_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won"];

export const STAGE_LABEL: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const DEFAULT_PROBABILITY: Record<Stage, number> = {
  new: 5,
  qualified: 20,
  proposal: 40,
  negotiation: 70,
  won: 100,
  lost: 0,
};

/** Fill colors for dots, bars and chart marks. */
export const STAGE_COLOR: Record<Stage, string> = {
  new: "var(--sea-mist)",
  qualified: "var(--cerulean)",
  proposal: "var(--marigold)",
  negotiation: "var(--coral)",
  won: "var(--sea-green)",
  lost: "var(--slate)",
};

/** Raw values, for SVG attributes in places where CSS variables can't reach. */
export const STAGE_HEX: Record<Stage, string> = {
  new: "#CDD8DB",
  qualified: "#118AB2",
  proposal: "#FFC145",
  negotiation: "#F78C6B",
  won: "#06D6A0",
  lost: "#5B7A85",
};

export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage);

export const STATUSES = ["lead", "qualified", "customer"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};
