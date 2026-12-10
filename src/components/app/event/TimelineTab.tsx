import { type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { GanttChart, Link2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, EmptyState, ErrorNote, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { barPosition, ganttRange, isBlocked } from "@/lib/gantt";
import { cn } from "@/lib/utils";

interface Row { id: string; label: string; kind: "event" | "function" | "milestone" | "task"; from: string; to: string; blocked?: boolean; done?: boolean }

export function TimelineTab({ eventId, startDate, endDate }: { eventId: string; startDate: string; endDate: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const canEdit = can("tasks", "edit");
  const q = useQuery({
    queryKey: ["timeline", orgId, eventId],
    queryFn: async () => {
      const [fn, ms, tk] = await Promise.all([
        supabase.from("event_functions").select("id, name, function_date").eq("event_id", eventId).order("function_date"),
        supabase.from("event_milestones").select("id, title, due_date, completed_at").eq("event_id", eventId).order("due_date"),
        supabase.from("tasks").select("id, title, status, due_date, created_at").eq("event_id", eventId).order("due_date", { nullsFirst: false }),
      ]);
      if (fn.error) throw fn.error;
      if (ms.error) throw ms.error;
      if (tk.error) throw tk.error;
      const ids = (tk.data ?? []).map((t) => t.id);
      const dp = ids.length ? await supabase.from("task_dependencies").select("task_id, depends_on_id").in("task_id", ids) : { data: [], error: null };
      if (dp.error) throw dp.error;
      return { functions: fn.data ?? [], milestones: ms.data ?? [], tasks: tk.data ?? [], deps: dp.data ?? [] };
    },
  });
  const invalidate = async () => { await qc.invalidateQueries({ queryKey: ["timeline", orgId, eventId] }); };
  const addDep = useMutation({
    mutationFn: async (fd: FormData) => {
      const task_id = fdText(fd, "task_id"), depends_on_id = fdText(fd, "depends_on_id");
      if (!task_id || !depends_on_id) throw new Error("Pick both tasks.");
      if (task_id === depends_on_id) throw new Error("A task can't wait on itself.");
      const { error } = await supabase.from("task_dependencies").insert({ organization_id: orgId, task_id, depends_on_id });
      if (error) throw new Error(error.code === "23505" ? "That dependency already exists." : error.message);
    },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const delDep = useMutation({
    mutationFn: async (d: { task_id: string; depends_on_id: string }) => { const { error } = await supabase.from("task_dependencies").delete().eq("task_id", d.task_id).eq("depends_on_id", d.depends_on_id); if (error) throw error; },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });

  if (q.isError) return <ErrorNote error={q.error} />;
  if (q.isPending) return <Skeleton className="h-72" />;
  const { functions, milestones, tasks, deps } = q.data;
  const status = (id: string) => tasks.find((t) => t.id === id)?.status;
  const title = (id: string) => tasks.find((t) => t.id === id)?.title ?? "Task";
  const rows: Row[] = [
    { id: "event", label: "Event", kind: "event", from: startDate, to: endDate },
    ...functions.map((f): Row => ({ id: f.id, label: f.name, kind: "function", from: f.function_date, to: f.function_date })),
    ...milestones.map((m): Row => ({ id: m.id, label: m.title, kind: "milestone", from: m.due_date, to: m.due_date, done: m.completed_at !== null })),
    ...tasks.filter((t) => t.due_date).map((t): Row => {
      const created = t.created_at.slice(0, 10), due = t.due_date ?? created;
      return { id: t.id, label: t.title, kind: "task", from: created < due ? created : due, to: due, done: t.status === "completed", blocked: isBlocked(t.id, deps, status) };
    }),
  ];
  const range = ganttRange(rows.flatMap((r) => [r.from, r.to]));
  const undated = tasks.filter((t) => !t.due_date).length;
  const opts = tasks.map((t) => ({ value: t.id, label: t.title }));

  return (
    <div className="grid gap-4">
      <Card title="Timeline">
        {!range || rows.length === 1 ? <EmptyState icon={GanttChart} title="Nothing to plot yet" body="Functions, milestones and tasks with due dates appear here on one timeline." /> : (
          <div className="grid gap-1.5">
            <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 text-xs text-muted-foreground sm:grid-cols-[12rem_minmax(0,1fr)]"><span /><div className="flex justify-between"><span>{formatDate(range.start, "d MMM")}</span><span>{formatDate(range.end, "d MMM yyyy")}</span></div></div>
            {rows.map((r) => {
              const p = barPosition(range, r.from, r.to);
              return (
                <div key={`${r.kind}-${r.id}`} className="grid grid-cols-[8rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                  <p className={cn("truncate text-xs", r.kind === "event" && "font-semibold", r.done && "text-muted-foreground line-through")} title={r.label}>{r.label}</p>
                  <div className="relative h-5 rounded bg-muted/50">
                    <div title={`${formatDate(r.from, "d MMM")} – ${formatDate(r.to, "d MMM")}`} style={{ left: `${p.left}%`, width: `max(${p.width}%, 6px)` }} className={cn("absolute inset-y-0.5 rounded",
                      r.kind === "event" ? "bg-primary" : r.kind === "function" ? "bg-champagne" : r.kind === "milestone" ? "bg-warning/80" : r.blocked ? "bg-destructive/70" : r.done ? "bg-success/70" : "bg-foreground/30")} />
                  </div>
                </div>
              );
            })}
            <p className="mt-2 text-xs text-muted-foreground">Gold: functions · amber: milestones · grey: tasks (from creation to due date) · red: waiting on unfinished tasks.{undated ? ` ${undated} task${undated > 1 ? "s" : ""} without a due date not shown.` : ""}</p>
          </div>
        )}
      </Card>
      <Card title="Task dependencies">
        {canEdit && tasks.length > 1 && (
          <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; addDep.mutate(new FormData(f), { onSuccess: () => f.reset() }); }} className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] sm:items-center">
            <NativeSelect name="task_id" aria-label="Task" defaultValue="" placeholder="Task…" options={opts} />
            <span className="text-xs text-muted-foreground">waits on</span>
            <NativeSelect name="depends_on_id" aria-label="Waits on" defaultValue="" placeholder="Task…" options={opts} />
            <Button type="submit" size="sm" className="h-9" disabled={addDep.isPending}>Link</Button>
          </form>
        )}
        {tasks.length < 2 && <p className="text-sm text-muted-foreground">Add at least two tasks to this event to link them.</p>}
        {deps.length === 0 ? (tasks.length > 1 && <p className="text-sm text-muted-foreground">No dependencies yet.</p>) : (
          <ul className="grid gap-2">
            {deps.map((d) => (
              <li key={d.task_id + d.depends_on_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-sm">
                <Link2 className="size-4 text-muted-foreground" />
                <p className="min-w-0 truncate"><span className="font-medium">{title(d.task_id)}</span> <span className="text-muted-foreground">waits on</span> {title(d.depends_on_id)} {isBlocked(d.task_id, [d], status) ? <Pill tone="danger">Blocked</Pill> : <Pill tone="success">Clear</Pill>}</p>
                {canEdit ? <Button size="icon" variant="ghost" className="size-7" aria-label="Remove dependency" onClick={() => delDep.mutate(d)}><X className="size-3.5" /></Button> : <span />}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
