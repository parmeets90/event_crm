import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type DragEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { KanbanSquare, List, ListChecks, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote, PageHeader, Pill, priorityTone } from "@/components/app/ui";
import { TaskList, useUpdateTask } from "@/components/app/TaskList";
import { useQuickCreate } from "@/components/app/quick-create";
import { useOrg } from "@/lib/org";
import { PRIORITIES, TASK_STATUSES, labelOf, type TaskStatus } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/tasks")({
  validateSearch: z.object({ view: z.string().optional(), mine: z.string().optional() }),
  component: TasksPage,
});

function TasksPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const { orgId, userId, can } = useOrg();
  const quick = useQuickCreate();
  const upd = useUpdateTask();
  const [over, setOver] = useState<TaskStatus | null>(null);
  const q = useQuery({
    queryKey: ["tasks", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("tasks").select("id, title, status, priority, due_date, assigned_to, assignee:profiles!tasks_assigned_to_fkey(full_name), event:events(name)").eq("organization_id", orgId).order("due_date", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const tasks = useMemo(() => (q.data ?? []).filter((t) => s.mine !== "1" || t.assigned_to === userId), [q.data, s.mine, userId]);
  const view = s.view === "board" ? "board" : "list";
  const onDrop = (e: DragEvent, status: TaskStatus) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) upd.mutate({ id, status }); };

  return (
    <>
      <PageHeader title="Tasks" subtitle="What your team is working on." actions={
        <>
          <div className="flex rounded-md border bg-card p-0.5">
            <Button size="sm" variant={view === "list" ? "secondary" : "ghost"} className="h-7" onClick={() => void navigate({ search: (p) => ({ ...p, view: "list" }) })}><List className="size-4" /> List</Button>
            <Button size="sm" variant={view === "board" ? "secondary" : "ghost"} className="h-7" onClick={() => void navigate({ search: (p) => ({ ...p, view: "board" }) })}><KanbanSquare className="size-4" /> Board</Button>
          </div>
          <Button size="sm" variant={s.mine === "1" ? "secondary" : "outline"} onClick={() => void navigate({ search: (p) => ({ ...p, mine: p.mine === "1" ? undefined : "1" }) })}>Assigned to me</Button>
          {can("tasks", "create") && <Button size="sm" onClick={() => quick("task")}><Plus className="size-4" /> New task</Button>}
        </>
      } />
      {q.isError && <ErrorNote error={q.error} />}
      {q.isPending ? <Skeleton className="h-96 rounded-xl" /> : tasks.length === 0 ? (
        <EmptyState icon={ListChecks} title="No tasks" body="Create tasks for your team and link them to events." action={can("tasks", "create") && <Button onClick={() => quick("task")}>New task</Button>} />
      ) : view === "list" ? (
        <div className="overflow-hidden rounded-xl border bg-card"><TaskList tasks={tasks} /></div>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="flex gap-3">
            {TASK_STATUSES.map((st) => {
              const items = tasks.filter((t) => t.status === st.value);
              return (
                <section key={st.value} onDragOver={(e) => { e.preventDefault(); setOver(st.value); }} onDragLeave={() => setOver(null)} onDrop={(e) => onDrop(e, st.value)}
                  className={cn("w-72 shrink-0 rounded-xl border bg-muted/50", over === st.value && "border-ring bg-champagne-soft/40")}>
                  <h3 className="px-3 py-2.5 text-xs font-semibold uppercase tracking-wide">{st.label} <span className="ml-1 font-normal text-muted-foreground">{items.length}</span></h3>
                  <div className="grid min-h-24 gap-2 px-2 pb-2">
                    {items.map((t) => (
                      <div key={t.id} draggable={can("tasks", "edit")} onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)} className="cursor-grab rounded-lg border bg-card p-3 shadow-xs">
                        <p className="text-sm font-medium">{t.title}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{t.event?.name ?? "No event"}</p>
                        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                          <span>{t.assignee?.full_name ?? "Unassigned"}</span>
                          <span className="flex items-center gap-1.5">{t.priority !== "medium" && <Pill tone={priorityTone(t.priority)}>{labelOf(PRIORITIES, t.priority)}</Pill>}{t.due_date && formatDate(t.due_date, "d MMM")}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
