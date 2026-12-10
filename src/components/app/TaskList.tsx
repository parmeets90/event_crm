import { useToday } from "@/lib/use-today";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Pill, priorityTone } from "./ui";
import { NativeSelect } from "./NativeSelect";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/lib/org";
import { PRIORITIES, TASK_STATUSES, labelOf, type LeadPriority, type TaskStatus } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface TaskRow { id: string; title: string; status: TaskStatus; priority: LeadPriority; due_date: string | null; assignee?: { full_name: string | null } | null; event?: { name: string } | null }

export function useUpdateTask() {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TaskStatus }) => {
      const { error } = await supabase.from("tasks").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["tasks", orgId] }),
    onError: (e) => toast.error(e.message),
  });
}

export function TaskList({ tasks }: { tasks: TaskRow[] }) {
  const upd = useUpdateTask();
  const { can } = useOrg();
  const today = useToday();
  return (
    <ul className="divide-y">
      {tasks.map((t) => {
        const done = t.status === "completed";
        const overdue = !done && t.due_date !== null && t.due_date < today;
        return (
          <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto_150px]">
            <Checkbox aria-label={`Complete ${t.title}`} checked={done} disabled={!can("tasks", "edit")} onCheckedChange={(c) => upd.mutate({ id: t.id, status: c ? "completed" : "todo" })} />
            <div className="min-w-0">
              <p className={cn("truncate text-sm", done && "text-muted-foreground line-through")}>{t.title}</p>
              <p className="truncate text-xs text-muted-foreground">
                {t.event?.name ? `${t.event.name} · ` : ""}{t.assignee?.full_name ?? "Unassigned"}
                {t.due_date && <span className={overdue ? "text-destructive" : undefined}> · due {formatDate(t.due_date, "d MMM")}</span>}
              </p>
            </div>
            <span className="hidden sm:block">{t.priority !== "medium" && <Pill tone={priorityTone(t.priority)}>{labelOf(PRIORITIES, t.priority)}</Pill>}</span>
            <div className="col-span-2 sm:col-span-1">
              <NativeSelect value={t.status} disabled={!can("tasks", "edit")} options={TASK_STATUSES} aria-label="Task status" className="h-8 text-xs"
                onChange={(e) => { const s = TASK_STATUSES.find((x) => x.value === e.target.value); if (s) upd.mutate({ id: t.id, status: s.value }); }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
