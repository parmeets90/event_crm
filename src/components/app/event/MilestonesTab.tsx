import { type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Flag, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote, Pill } from "@/components/app/ui";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { useToday } from "@/lib/use-today";
import { cn } from "@/lib/utils";

export function MilestonesTab({ eventId }: { eventId: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const canEdit = can("events", "edit");
  const key = ["milestones", orgId, eventId];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("event_milestones").select("*").eq("event_id", eventId).order("due_date");
      if (error) throw error;
      return data ?? [];
    },
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: async (fd: FormData) => {
      const title = fdText(fd, "title").trim(), due_date = fdText(fd, "due_date");
      if (!title || !due_date) throw new Error("Title and due date are required.");
      const { error } = await supabase.from("event_milestones").insert({ organization_id: orgId, event_id: eventId, title, due_date });
      if (error) throw error;
    },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const toggle = useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => { const { error } = await supabase.from("event_milestones").update({ completed_at: done ? new Date().toISOString() : null }).eq("id", id); if (error) throw error; },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("event_milestones").delete().eq("id", id); if (error) throw error; },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const form = e.currentTarget; add.mutate(new FormData(form), { onSuccess: () => form.reset() }); };
  const rows = q.data ?? [];
  const done = rows.filter((m) => m.completed_at).length;
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <header className="flex items-center justify-between border-b px-4 py-3"><h2 className="text-sm font-semibold">Milestones</h2><span className="text-xs text-muted-foreground">{done} of {rows.length} reached</span></header>
      {canEdit && (
        <form onSubmit={submit} className="grid gap-2 border-b p-4 sm:grid-cols-[minmax(0,1fr)_10rem_auto]">
          <Input name="title" aria-label="Milestone" placeholder="e.g. Décor design signed off" required />
          <Input name="due_date" aria-label="Due date" type="date" required />
          <Button type="submit" size="sm" className="h-9" disabled={add.isPending}>Add</Button>
        </form>
      )}
      {q.isError && <div className="p-4"><ErrorNote error={q.error} /></div>}
      {q.isPending ? <Skeleton className="m-4 h-24" /> : rows.length === 0 ? (
        <div className="p-4"><EmptyState icon={Flag} title="No milestones" body="Track the checkpoints that lead to the event day — venue booked, menu tasting, final payment." /></div>
      ) : (
        <ol>
          {rows.map((m) => {
            const late = !m.completed_at && m.due_date < today;
            return (
              <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 border-b px-4 py-3 last:border-b-0">
                <Checkbox checked={m.completed_at !== null} disabled={!canEdit} aria-label={`Mark ${m.title} reached`} onCheckedChange={(v) => toggle.mutate({ id: m.id, done: v === true })} />
                <p className={cn("truncate text-sm", m.completed_at && "text-muted-foreground line-through")}>{m.title}</p>
                {late ? <Pill tone="danger">Overdue · {formatDate(m.due_date, "d MMM")}</Pill> : <span className="text-xs text-muted-foreground">{formatDate(m.due_date, "d MMM yyyy")}</span>}
                {canEdit ? <Button size="icon" variant="ghost" className="size-7" aria-label={`Delete ${m.title}`} onClick={() => del.mutate(m.id)}><Trash2 className="size-3.5" /></Button> : <span />}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
