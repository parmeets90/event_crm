import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, Layers, MapPin, Pencil, Plus, Trash2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote } from "@/components/app/ui";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { fdText } from "@/lib/form-data";
import { logActivity, useOrg } from "@/lib/org";
import { formatDate, formatMoney } from "@/lib/format";

export type EventFunction = Tables<"event_functions">;
const PRESETS = ["Mehndi", "Haldi", "Sangeet", "Wedding", "Reception", "Cocktail", "Keynote", "Gala dinner"];

export function useEventFunctions(eventId: string) {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ["event_functions", orgId, eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("event_functions").select("*").eq("event_id", eventId).order("function_date").order("start_time", { nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}

const time = (t: string | null) => (t ? t.slice(0, 5) : null);

export function FunctionsTab({ eventId, startDate }: { eventId: string; startDate: string }) {
  const { orgId, userId, can, currency } = useOrg();
  const qc = useQueryClient();
  const q = useEventFunctions(eventId);
  const [editing, setEditing] = useState<EventFunction | "new" | null>(null);
  const [deleting, setDeleting] = useState<EventFunction | null>(null);
  const canEdit = can("events", "edit");

  const del = useMutation({
    mutationFn: async (f: EventFunction) => {
      const { error } = await supabase.from("event_functions").delete().eq("id", f.id);
      if (error) throw error;
      await logActivity(orgId, userId, "event", eventId, "function_removed", `Removed function ${f.name}`);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["event_functions", orgId] }); await qc.invalidateQueries({ queryKey: ["run_of_show", orgId, eventId] }); toast.success("Function removed"); },
    onError: (e) => toast.error(e.message),
  });

  const rows = q.data ?? [];
  const total = rows.reduce((s, f) => s + f.budget, 0);
  return (
    <>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="truncate text-sm text-muted-foreground">{rows.length} function{rows.length === 1 ? "" : "s"}{total > 0 ? ` · ${formatMoney(total, currency)} budgeted` : ""}</p>
        {canEdit && <Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" /> Add function</Button>}
      </div>
      {q.isError && <ErrorNote error={q.error} />}
      {q.isPending ? <Skeleton className="h-40" /> : rows.length === 0 ? (
        <EmptyState icon={Layers} title="No functions yet" body="Split this event into its ceremonies or sessions — Mehndi, Sangeet, Reception — each with its own date, venue and budget." action={canEdit ? <Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" /> Add function</Button> : undefined} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {rows.map((f) => (
            <article key={f.id} className="rounded-xl border bg-card p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <h3 className="truncate font-display text-base font-semibold">{f.name}</h3>
                {canEdit && <div className="flex shrink-0 gap-1"><Button size="icon" variant="ghost" className="size-7" aria-label={`Edit ${f.name}`} onClick={() => setEditing(f)}><Pencil className="size-3.5" /></Button><Button size="icon" variant="ghost" className="size-7" aria-label={`Delete ${f.name}`} onClick={() => setDeleting(f)}><Trash2 className="size-3.5" /></Button></div>}
              </div>
              <ul className="mt-2 grid gap-1.5 text-sm text-muted-foreground">
                <li className="flex items-center gap-2"><CalendarDays className="size-3.5 shrink-0" /><span className="truncate">{formatDate(f.function_date, "EEE, d MMM yyyy")}{time(f.start_time) ? ` · ${time(f.start_time)}${time(f.end_time) ? `–${time(f.end_time)}` : ""}` : ""}</span></li>
                {f.venue && <li className="flex items-center gap-2"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{f.venue}</span></li>}
                {f.guest_count !== null && <li className="flex items-center gap-2"><Users className="size-3.5 shrink-0" />{f.guest_count.toLocaleString("en-IN")} guests</li>}
              </ul>
              {f.budget > 0 && <p className="mt-3 border-t pt-3 text-sm">Budget <span className="font-medium">{formatMoney(f.budget, currency)}</span></p>}
              {f.notes && <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-sm">{f.notes}</p>}
            </article>
          ))}
        </div>
      )}
      <Sheet open={editing !== null} onOpenChange={(o) => { if (!o) setEditing(null); }}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader className="px-6 pt-6"><SheetTitle>{editing === "new" ? "New function" : "Edit function"}</SheetTitle></SheetHeader>
          <div className="px-6 pb-8">{editing !== null && <FunctionForm eventId={eventId} startDate={startDate} fn={editing === "new" ? null : editing} onDone={() => setEditing(null)} />}</div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={deleting !== null} onOpenChange={(o) => { if (!o) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>Its run-of-show cues are removed too. Tasks linked to it stay on the event.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (deleting) del.mutate(deleting); }}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function FunctionForm({ eventId, startDate, fn, onDone }: { eventId: string; startDate: string; fn: EventFunction | null; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      const function_date = fdText(fd, "function_date");
      if (!name || !function_date) throw new Error("Name and date are required.");
      const start_time = str(fd, "start_time"), end_time = str(fd, "end_time");
      if (start_time && end_time && end_time < start_time) throw new Error("End time must be after start time.");
      const row = { name, function_date, start_time, end_time, venue: str(fd, "venue"), guest_count: num(fd, "guest_count"), budget: num(fd, "budget") ?? 0, notes: str(fd, "notes") };
      if (row.budget < 0) throw new Error("Budget can't be negative.");
      if (fn) {
        const { error } = await supabase.from("event_functions").update(row).eq("id", fn.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("event_functions").insert({ ...row, organization_id: orgId, event_id: eventId });
        if (error) throw error;
        await logActivity(orgId, userId, "event", eventId, "function_added", `Added function ${name}`);
      }
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["event_functions", orgId] }); toast.success(fn ? "Function updated" : "Function added"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); };
  return (
    <form onSubmit={submit} className="grid gap-4 pt-4">
      <FormField label="Name" htmlFor="fn-name">
        <Input id="fn-name" name="name" list="fn-presets" required defaultValue={fn?.name ?? ""} placeholder="e.g. Sangeet" />
        <datalist id="fn-presets">{PRESETS.map((p) => <option key={p} value={p} />)}</datalist>
      </FormField>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Date" htmlFor="fn-date"><Input id="fn-date" name="function_date" type="date" required defaultValue={fn?.function_date ?? startDate} /></FormField>
        <FormField label="Starts" htmlFor="fn-start"><Input id="fn-start" name="start_time" type="time" defaultValue={time(fn?.start_time ?? null) ?? ""} /></FormField>
        <FormField label="Ends" htmlFor="fn-end"><Input id="fn-end" name="end_time" type="time" defaultValue={time(fn?.end_time ?? null) ?? ""} /></FormField>
      </div>
      <FormField label="Venue" htmlFor="fn-venue"><Input id="fn-venue" name="venue" defaultValue={fn?.venue ?? ""} /></FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Guests" htmlFor="fn-guests"><Input id="fn-guests" name="guest_count" type="number" min={0} defaultValue={fn?.guest_count ?? ""} /></FormField>
        <FormField label="Budget" htmlFor="fn-budget"><Input id="fn-budget" name="budget" type="number" min={0} step="0.01" defaultValue={fn?.budget ?? ""} /></FormField>
      </div>
      <FormField label="Notes" htmlFor="fn-notes"><Textarea id="fn-notes" name="notes" rows={3} defaultValue={fn?.notes ?? ""} /></FormField>
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : fn ? "Save changes" : "Add function"}</Button>
    </form>
  );
}
