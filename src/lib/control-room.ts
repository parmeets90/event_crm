import type { Database } from "@/integrations/supabase/types";

type Task = Database["public"]["Tables"]["tasks"]["Row"];
type Cue = Database["public"]["Tables"]["run_of_show_items"]["Row"];

export function openTasks(rows: readonly Pick<Task, "id" | "title" | "status" | "due_date" | "priority">[], day: string) {
  return rows.filter((r) => r.status !== "completed" && r.status !== "cancelled")
    .map((r) => ({ ...r, overdue: r.due_date !== null && r.due_date < day }))
    .toSorted((a, b) => Number(b.status === "blocked") - Number(a.status === "blocked") || Number(b.overdue) - Number(a.overdue) || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
}

export function dayCues<T extends Pick<Cue, "cue_date" | "cue_time" | "is_done">>(rows: readonly T[], day: string) {
  const cues = rows.filter((r) => r.cue_date === day).toSorted((a, b) => a.cue_time.localeCompare(b.cue_time));
  return { cues, next: cues.find((r) => !r.is_done), done: cues.filter((r) => r.is_done).length };
}
