const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** "$48,200". Money is stored in cents. */
export function money(cents: number | null | undefined): string {
  return whole.format(Math.round((cents ?? 0) / 100));
}

/** "$1.2M", "$48K", "$900": only for chart axes and tight summaries. */
export function compactMoney(cents: number): string {
  const dollars = cents / 100;
  const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, ""));
  // A unit is used once its rounded value reaches 1, so $999,950 is "$1M", not "$1000K".
  const thousands = Math.round(dollars / 100) / 10;
  if (Math.abs(thousands) >= 1000) return `$${trim(Math.round(dollars / 100_000) / 10)}M`;
  if (Math.abs(Math.round(dollars)) >= 1000) return `$${trim(thousands)}K`;
  return `$${Math.round(dollars)}`;
}

export function percent(value: number | null | undefined): string {
  return value == null ? "–" : `${Math.round(value)}%`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Mar 12, 2026" from "2026-03-12" or an ISO date-time. */
export function date(iso: string | null | undefined): string {
  if (!iso) return "–";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

/** "Mar 12" without the year. */
export function shortDate(iso: string): string {
  const [, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

/** "Mar 12, 2026, 2:30 PM". */
export function dateTime(iso: string): string {
  const [h, min] = iso.slice(11, 16).split(":").map(Number);
  if (Number.isNaN(h)) return date(iso);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${date(iso)}, ${hour}:${String(min).padStart(2, "0")} ${suffix}`;
}

/** "Jan" from "2026-01". */
export function monthLabel(key: string): string {
  return MONTHS[Number(key.slice(5, 7)) - 1];
}

/** "Monday, December 29, 2026". */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** Add days to a YYYY-MM-DD date. */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const result = new Date(Date.UTC(y, m - 1, d + days));
  return result.toISOString().slice(0, 10);
}

export function initials(name: string | null | undefined): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Dollars typed in a form ("48,200" or "48200.50") to cents. */
export function dollarsToCents(text: string): number {
  return Math.round(Number(text.replace(/[$,\s]/g, "")) * 100);
}

export function centsToDollars(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? String(dollars) : dollars.toFixed(2);
}

/**
 * Where a saved website should link to. A bare "acme.com" gets "https://" in front; anything with
 * another scheme ("javascript:", "data:", "ftp:") gets no link at all and is shown as plain text.
 */
export function websiteHref(website: string): string | null {
  const value = website.trim();
  if (/^https?:\/\//i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^[^:/]+:\d+(\/|$)/.test(value)) return null;
  if (value.startsWith("//")) return `https:${value}`;
  return `https://${value}`;
}

/** Today's date on this computer, "2026-03-12". (toISOString would give the UTC date.) */
export function localToday(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
