import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ListOrdered, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { EmptyState, ErrorNote } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { fdText } from "@/lib/form-data";
import { useMembers, useOrg } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { sortCues } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import { useEventFunctions } from "./FunctionsTab";

export function RunOfShowTab({ eventId, startDate }: { eventId: string; startDate: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const fns = useEventFunctions(eventId);
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");
  const canEdit = can("events", "edit");
  const q = useQuery({
    queryKey: ["run_of_show", orgId, eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("run_of_show_items").select("*, owner:profiles!run_of_show_items_owner_id_fkey(full_name), fn:event_functions(name)").eq("event_id", eventId);
      if (error) throw error;
      return sortCues(data ?? []);
    },
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["run_of_show", orgId, eventId] });
  const toggle = useMutation({
    mutationFn: async ({ id, is_done }: { id: string; is_done: boolean }) => { const { error } = await supabase.from("run_of_show_items").update({ is_done }).eq("id", id); if (error) throw error; },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("run_of_show_items").delete().eq("id", id); if (error) throw error; },
    onSuccess: invalidate, onError: (e) => toast.error(e.message),
  });

  const rows = (q.data ?? []).filter((r) => !filter || r.function_id === filter);
  const days = [...new Set(rows.map((r) => r.cue_date))];
  const fnOptions = (fns.data ?? []).map((f) => ({ value: f.id, label: f.name }));
  return (
    <>
      <div className="mb-3 grid gap-3 sm:flex sm:items-center sm:justify-between">
        <div className="sm:w-56"><NativeSelect aria-label="Filter by function" value={filter} onChange={(e) => setFilter(e.target.value)} options={fnOptions} placeholder="All functions" /></div>
        {canEdit && <Button size="sm" onClick={() => setAdding(true)}><Plus className="size-4" /> Add cue</Button>}
      </div>
      {q.isError && <ErrorNote error={q.error} />}
      {q.isPending ? <Skeleton className="h-40" /> : rows.length === 0 ? (
        <EmptyState icon={ListOrdered} title="No run of show yet" body="Build the minute-by-minute schedule: baraat arrival, stage entry, first dance, dinner service." />
      ) : (
        <div className="grid gap-4">
          {days.map((d) => (
            <section key={d} className="overflow-hidden rounded-xl border bg-card">
              <header className="border-b px-4 py-2.5 text-sm font-semibold">{formatDate(d, "EEEE, d MMM yyyy")}</header>
              <ol>
                {rows.filter((r) => r.cue_date === d).map((r) => (
                  <li key={r.id} className="grid grid-cols-[auto_3.5rem_minmax(0,1fr)_auto] items-start gap-3 border-b px-4 py-3 last:border-b-0">
                    <Checkbox className="mt-0.5" checked={r.is_done} disabled={!canEdit} aria-label={`Mark ${r.title} done`} onCheckedChange={(v) => toggle.mutate({ id: r.id, is_done: v === true })} />
                    <span className="font-mono text-sm tabular-nums">{r.cue_time.slice(0, 5)}</span>
                    <div className="min-w-0">
                      <p className={cn("truncate text-sm font-medium", r.is_done && "text-muted-foreground line-through")}>{r.title}</p>
                      <p className="truncate text-xs text-muted-foreground">{[r.fn?.name, r.duration_min ? `${r.duration_min} min` : null, r.owner?.full_name].filter(Boolean).join(" · ") || "—"}</p>
                      {r.notes && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{r.notes}</p>}
                    </div>
                    {canEdit ? <Button size="icon" variant="ghost" className="size-7 shrink-0" aria-label={`Delete ${r.title}`} onClick={() => del.mutate(r.id)}><Trash2 className="size-3.5" /></Button> : <span />}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
      <Sheet open={adding} onOpenChange={setAdding}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="px-6 pt-6"><SheetTitle>New cue</SheetTitle></SheetHeader>
          <div className="px-6 pb-8"><CueForm eventId={eventId} startDate={startDate} fnOptions={fnOptions} fns={fns.data ?? []} defaultFn={filter} onDone={() => setAdding(false)} /></div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function CueForm({ eventId, startDate, fnOptions, fns, defaultFn, onDone }: { eventId: string; startDate: string; fnOptions: { value: string; label: string }[]; fns: { id: string; function_date: string }[]; defaultFn: string; onDone: () => void }) {
  const { orgId } = useOrg();
  const members = useMembers();
  const qc = useQueryClient();
  const [fnId, setFnId] = useState(defaultFn);
  const fnDate = fns.find((f) => f.id === fnId)?.function_date;
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const title = fdText(fd, "title").trim();
      const cue_date = fdText(fd, "cue_date"), cue_time = fdText(fd, "cue_time");
      if (!title || !cue_date || !cue_time) throw new Error("Title, date and time are required.");
      const { error } = await supabase.from("run_of_show_items").insert({ organization_id: orgId, event_id: eventId, function_id: str(fd, "function_id"), title, cue_date, cue_time, duration_min: num(fd, "duration_min"), owner_id: str(fd, "owner_id"), notes: str(fd, "notes") });
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["run_of_show", orgId, eventId] }); toast.success("Cue added"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); };
  const memberOptions = (members.data ?? []).map((m) => ({ value: m.user_id, label: m.profiles?.full_name ?? "Team member" }));
  return (
    <form onSubmit={submit} className="grid gap-4 pt-4">
      <FormField label="What happens" htmlFor="cue-title"><Input id="cue-title" name="title" required placeholder="e.g. Couple's stage entry" /></FormField>
      <FormField label="Function" htmlFor="cue-fn"><NativeSelect id="cue-fn" name="function_id" value={fnId} onChange={(e) => setFnId(e.target.value)} options={fnOptions} placeholder="Whole event" /></FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Date" htmlFor="cue-date"><Input key={fnDate ?? "event"} id="cue-date" name="cue_date" type="date" required defaultValue={fnDate ?? startDate} /></FormField>
        <FormField label="Time" htmlFor="cue-time"><Input id="cue-time" name="cue_time" type="time" required /></FormField>
        <FormField label="Minutes" htmlFor="cue-dur"><Input id="cue-dur" name="duration_min" type="number" min={0} /></FormField>
      </div>
      <FormField label="Owner" htmlFor="cue-owner"><NativeSelect id="cue-owner" name="owner_id" defaultValue="" options={memberOptions} placeholder="Unassigned" /></FormField>
      <FormField label="Notes" htmlFor="cue-notes"><Input id="cue-notes" name="notes" placeholder="Music cue, mic, lighting…" /></FormField>
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Add cue"}</Button>
    </form>
  );
}
