import type { LeadPriority } from "./constants";

export interface ScorableLead {
  email: string | null;
  phone: string | null;
  event_date: string | null;
  budget_max: number | null;
  guest_count: number | null;
  priority: LeadPriority;
  source: string;
}

/** 0-100 score: completeness of contact details, event clarity, budget size and source quality. */
export function scoreLead(l: ScorableLead): number {
  let s = 0;
  if (l.phone) s += 15;
  if (l.email) s += 10;
  if (l.event_date) s += 15;
  if (l.guest_count && l.guest_count > 0) s += 10;
  const b = l.budget_max ?? 0;
  if (b >= 1_000_000) s += 25;
  else if (b >= 300_000) s += 18;
  else if (b > 0) s += 10;
  if (l.source === "referral" || l.source === "walk_in") s += 15;
  else if (l.source !== "manual") s += 8;
  s += { low: 0, medium: 3, high: 7, urgent: 10 }[l.priority];
  return Math.min(100, s);
}
