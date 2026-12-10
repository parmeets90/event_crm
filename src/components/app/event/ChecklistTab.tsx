import { type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ListChecks, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote } from "@/components/app/ui";
import { fdText } from "@/lib/form-data";
import { logActivity, useOrg } from "@/lib/org";
import { cn } from "@/lib/utils";

type Phase = "readiness" | "closure";
const DEFAULTS: Record<Phase, string[]> = {
  readiness: ["Final guest count confirmed with venue", "All vendors confirmed with arrival times", "Run of show shared with team", "Equipment and décor dispatched", "Client approved final layout", "Emergency contacts list ready"],
  closure: ["All equipment returned and checked", "Vendor bills received", "Final invoice sent to client", "Balance payment received", "Client feedback collected", "Photos and documents archived"],
};
const META: Record<Phase, { title: string; action: string; status: "ready" | "completed"; body: string }> = {
  readiness: { title: "Readiness checklist", action: "Mark event ready", status: "ready", body: "What must be true before the event day." },
  closure: { title: "Closure checklist", action: "Close event", status: "completed", body: "What must be wrapped up before the event is closed." },
};

export function ChecklistTab({ eventId, eventStatus }: { eventId: string; eventStatus: string }) {
  return <div className="grid gap-4 lg:grid-cols-2"><Phase_ eventId={eventId} phase="readiness" eventStatus={eventStatus} /><Phase_ eventId={eventId} phase="closure" eventStatus={eventStatus} /></div>;
}

function Phase_({ eventId, phase, eventStatus }: { eventId: string; phase: Phase; eventStatus: string }) {
  const { orgId, userId, can } = useOrg();
  const qc = useQueryClient();
  const canEdit = can("events", "edit");
  const key = ["checklist", orgId, eventId, phase];
  const meta = META[phase];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("event_checklist_items").select("*").eq("event_id", eventId).eq("phase", phase).order("sort_order").order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: key });
  const add = useMutation({
    mutationFn: async (titles: string[]) => {
      const base = q.data?.length ?? 0;
      const { error } = await supabase.from("event_checklist_items").insert(titles.map((title, i) => ({ organization_id: orgId, event_id: eventId, phase, title, sort_order: base + i })));
      if (error) throw error;
    },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const toggle = useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => { const { error } = await supabase.from("event_checklist_items").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id); if (error) throw error; },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("event_checklist_items").delete().eq("id", id); if (error) throw error; },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const advance = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("events").update({ status: meta.status }).eq("id", eventId);
      if (error) throw error;
      await logActivity(orgId, userId, "event", eventId, "status", phase === "closure" ? "Event closed — closure checklist complete" : "Event marked ready — readiness checklist complete");
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["event", eventId] }); await qc.invalidateQueries({ queryKey: ["events", orgId] }); await qc.invalidateQueries({ queryKey: ["activity", orgId] }); toast.success(phase === "closure" ? "Event closed" : "Event marked ready"); },
    onError: (e) => toast.error(e.message),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; const t = fdText(new FormData(f), "title").trim(); if (t) add.mutate([t], { onSuccess: () => f.reset() }); };
  const rows = q.data ?? [];
  const done = rows.filter((r) => r.done_at).length;
  const complete = rows.length > 0 && done === rows.length;
  const already = eventStatus === meta.status || (phase === "readiness" && ["in_progress", "completed", "archived"].includes(eventStatus)) || (phase === "closure" && eventStatus === "archived");

  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-4 py-3">
        <div className="min-w-0"><h2 className="truncate text-sm font-semibold">{meta.title}</h2><p className="text-xs text-muted-foreground">{done} of {rows.length} done</p></div>
        {canEdit && !already && <Button size="sm" disabled={!complete || advance.isPending} title={complete ? undefined : "Tick every item first"} onClick={() => advance.mutate()}>{meta.action}</Button>}
      </header>
      {rows.length > 0 && <div className="h-1 bg-muted"><div className="h-full bg-success transition-all" style={{ width: `${(done / rows.length) * 100}%` }} /></div>}
      {canEdit && (
        <form onSubmit={submit} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 border-b p-4">
          <Input name="title" aria-label={`${meta.title} item`} placeholder="Add an item" required />
          <Button type="submit" size="sm" variant="outline" className="h-9" disabled={add.isPending}>Add</Button>
        </form>
      )}
      {q.isError && <div className="p-4"><ErrorNote error={q.error} /></div>}
      {q.isPending ? <Skeleton className="m-4 h-24" /> : rows.length === 0 ? (
        <div className="p-4"><EmptyState icon={ListChecks} title="No items yet" body={meta.body} action={canEdit ? <Button size="sm" variant="outline" disabled={add.isPending} onClick={() => add.mutate(DEFAULTS[phase])}>Use standard list</Button> : undefined} /></div>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-2.5 last:border-b-0">
              <Checkbox checked={r.done_at !== null} disabled={!canEdit} aria-label={`Mark ${r.title} done`} onCheckedChange={(v) => toggle.mutate({ id: r.id, done: v === true })} />
              <p className={cn("truncate text-sm", r.done_at && "text-muted-foreground line-through")}>{r.title}</p>
              {canEdit ? <Button size="icon" variant="ghost" className="size-7" aria-label={`Delete ${r.title}`} onClick={() => del.mutate(r.id)}><Trash2 className="size-3.5" /></Button> : <span />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
