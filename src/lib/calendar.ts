import { addDays, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from "date-fns";

/** Days (yyyy-MM-dd) shown on a Monday-first month grid for the month containing `month` (yyyy-MM). */
export function monthGrid(month: string): string[] {
  const first = parseISO(`${month}-01`);
  const start = startOfWeek(startOfMonth(first), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(first), { weekStartsOn: 1 });
  const days: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(format(d, "yyyy-MM-dd"));
  return days;
}

/** True when the inclusive range [start, end] covers `day`. ISO dates compare as strings. */
export function coversDay(start: string, end: string, day: string): boolean {
  return start <= day && day <= end;
}

/** Sort cues by date, then time. */
export function sortCues<T extends { cue_date: string; cue_time: string }>(rows: readonly T[]): T[] {
  return rows.toSorted((a, b) => (a.cue_date + a.cue_time).localeCompare(b.cue_date + b.cue_time));
}
