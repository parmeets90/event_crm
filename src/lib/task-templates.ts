import { z } from "zod";
import { PRIORITIES } from "./constants";

export type Priority = (typeof PRIORITIES)[number]["value"];
const priorityValues = PRIORITIES.map((p) => p.value);

export const templateItemSchema = z.object({
  title: z.string().trim().min(1),
  offset_days: z.number().int().min(-730).max(730),
  priority: z.string().refine((p) => priorityValues.some((v) => v === p)).catch("medium"),
});
export type TemplateItem = { title: string; offset_days: number; priority: Priority };

const toPriority = (p: string): Priority => PRIORITIES.find((x) => x.value === p)?.value ?? "medium";

/** Read stored items, dropping anything malformed. */
export function parseItems(raw: unknown): TemplateItem[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r) => {
    const p = templateItemSchema.safeParse(r);
    return p.success ? [{ title: p.data.title, offset_days: p.data.offset_days, priority: toPriority(p.data.priority) }] : [];
  });
}

/** Date `offset` days from an ISO date (negative = before). */
export function shiftDate(iso: string, offset: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
}

export const offsetLabel = (n: number) => n === 0 ? "On event day" : n < 0 ? `${-n} day${n === -1 ? "" : "s"} before` : `${n} day${n === 1 ? "" : "s"} after`;

/** Tasks to create for an event; titles already on the event (case-insensitive) are skipped. */
export function planTasks(items: TemplateItem[], eventStart: string, existingTitles: string[]) {
  const seen = new Set(existingTitles.map((t) => t.trim().toLowerCase()));
  const create: { title: string; due_date: string; priority: Priority }[] = [];
  const skipped: string[] = [];
  for (const i of items) {
    const key = i.title.trim().toLowerCase();
    if (seen.has(key)) { skipped.push(i.title); continue; }
    seen.add(key);
    create.push({ title: i.title.trim(), due_date: shiftDate(eventStart, i.offset_days), priority: i.priority });
  }
  return { create, skipped };
}
