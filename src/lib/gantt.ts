import { differenceInCalendarDays, parseISO } from "date-fns";

/** Earliest and latest ISO day among `days`, padded so a single day still has width. */
export function ganttRange(days: readonly string[]): { start: string; end: string; span: number } | null {
  if (days.length === 0) return null;
  const sorted = days.toSorted();
  const start = sorted[0] ?? "", end = sorted.at(-1) ?? start;
  return { start, end, span: differenceInCalendarDays(parseISO(end), parseISO(start)) + 1 };
}

/** Left offset and width (percent) of an inclusive [from, to] bar inside a range. */
export function barPosition(range: { start: string; span: number }, from: string, to: string): { left: number; width: number } {
  const a = differenceInCalendarDays(parseISO(from <= to ? from : to), parseISO(range.start));
  const b = differenceInCalendarDays(parseISO(from <= to ? to : from), parseISO(range.start)) + 1;
  return { left: (a / range.span) * 100, width: ((b - a) / range.span) * 100 };
}

/** A task is blocked while any task it waits on is not completed or cancelled. */
export function isBlocked(taskId: string, deps: readonly { task_id: string; depends_on_id: string }[], statusOf: (id: string) => string | undefined): boolean {
  return deps.some((d) => d.task_id === taskId && !["completed", "cancelled"].includes(statusOf(d.depends_on_id) ?? "completed"));
}
