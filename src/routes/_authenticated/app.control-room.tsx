import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Radio, RefreshCw, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { NativeSelect } from "@/components/app/NativeSelect";
import { EmptyState, ErrorNote, PageHeader, Pill, eventTone } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { dayCues, openTasks } from "@/lib/control-room";
import { guestCounts } from "@/lib/guests";
import { formatDate } from "@/lib/format";
import { EVENT_STATUSES, labelOf } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/app/control-room")({
  validateSearch: z.object({ event: z.string().optional(), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }),
  head: () => ({ meta: [
    { title: "Control Room · EventFlow" },
    { name: "description", content: "Event-day schedules, readiness, open tasks and guest arrivals." },
    { property: "og:title", content: "Control Room · EventFlow" },
    { property: "og:description", content: "Coordinate each event from its schedule, tasks and arrival counts." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ControlRoom,
});

function ControlRoom() {
  const { orgId, can } = useOrg();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const today = useToday();
  const events = useQuery({
    queryKey: ["events", orgId, "control-picker"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("id, name, start_date, end_date, status, venue").eq("organization_id", orgId).order("start_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: can("events", "view"),
  });
  const rows = events.data ?? [];
  const selected = rows.find((r) => r.id === search.event) ?? rows.find((r) => r.start_date <= today && r.end_date >= today && !["cancelled", "archived"].includes(r.status)) ?? rows[0];
  return <>
    <PageHeader title="Control Room" />
    {!can("events", "view") ? <p className="text-sm text-muted-foreground">Your role does not have access to events.</p> : events.isError ? <ErrorNote error={events.error} /> : events.isPending ? <Skeleton className="h-40" /> : !selected ? <EmptyState icon={Radio} title="No events yet" body="Create an event to open its control room." /> : <div className="grid gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full sm:w-80"><label className="mb-1 block text-xs text-muted-foreground" htmlFor="control-event">Event</label><NativeSelect id="control-event" value={selected.id} options={rows.map((r) => ({ value: r.id, label: r.name }))} onChange={(e) => void navigate({ search: { event: e.target.value } })} /></div>
        <div><label className="mb-1 block text-xs text-muted-foreground" htmlFor="control-day">Schedule date</label><Input id="control-day" type="date" value={search.day ?? today} onChange={(e) => { if (e.target.value) void navigate({ search: { event: selected.id, day: e.target.value } }); }} /></div>
        <Button variant="outline" onClick={() => void navigate({ search: { event: selected.id, day: today } })}>Today</Button>
        <Button variant="outline" asChild><Link to="/app/events/$eventId" params={{ eventId: selected.id }}>Open event <ArrowUpRight className="size-4" /></Link></Button>
      </div>
      <div className="border-b pb-4"><div className="flex flex-wrap items-center gap-3"><h2 className="break-words text-xl font-semibold">{selected.name}</h2><Pill tone={eventTone(selected.status)}>{labelOf(EVENT_STATUSES, selected.status)}</Pill></div><p className="mt-1 text-sm text-muted-foreground">{formatDate(selected.start_date)} – {formatDate(selected.end_date)}{selected.venue ? ` · ${selected.venue}` : ""}</p></div>
      <EventControl key={selected.id} eventId={selected.id} day={search.day ?? today} />
    </div>}
  </>;
}

function EventControl({ eventId, day }: { eventId: string; day: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const tasksAllowed = can("tasks", "view");
  const key = ["control-room", orgId, eventId, tasksAllowed];
  const q = useQuery({
    queryKey: key,
    refetchInterval: 30_000,
    queryFn: async () => {
      const [cues, checklist, guests, tasks] = await Promise.all([
        supabase.from("run_of_show_items").select("*, owner:profiles!run_of_show_items_owner_id_fkey(full_name)").eq("organization_id", orgId).eq("event_id", eventId).order("cue_date").order("cue_time"),
        supabase.from("event_checklist_items").select("id, title, done_at").eq("organization_id", orgId).eq("event_id", eventId).eq("phase", "readiness").order("sort_order"),
        supabase.from("event_guests").select("rsvp, party_size, checked_in_at").eq("organization_id", orgId).eq("event_id", eventId),
        tasksAllowed ? supabase.from("tasks").select("id, title, status, due_date, priority").eq("organization_id", orgId).eq("event_id", eventId) : Promise.resolve({ data: [], error: null }),
      ]);
      for (const result of [cues, checklist, guests, tasks]) if (result.error) throw result.error;
      return { cues: cues.data ?? [], checklist: checklist.data ?? [], guests: guests.data ?? [], tasks: tasks.data ?? [] };
    },
  });
  const toggle = useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      const { data, error } = await supabase.from("run_of_show_items").update({ is_done: done }).eq("organization_id", orgId).eq("event_id", eventId).eq("id", id).select("id").single();
      if (error) throw error;
      if (!data) throw new Error("Cue could not be updated.");
    },
    onSuccess: async () => { await Promise.all([qc.invalidateQueries({ queryKey: ["control-room", orgId, eventId] }), qc.invalidateQueries({ queryKey: ["run_of_show", orgId, eventId] })]); },
    onError: (e) => toast.error(e.message),
  });
  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError) return <ErrorNote error={q.error} />;
  if (!q.data) return null;
  const schedule = dayCues(q.data.cues, day);
  const tasks = openTasks(q.data.tasks, day);
  const counts = guestCounts(q.data.guests);
  const ready = q.data.checklist.filter((r) => r.done_at).length;
  return <div className="grid gap-6">
    <div className="flex items-center justify-between gap-3"><p className="text-xs text-muted-foreground">Last updated {q.dataUpdatedAt ? new Date(q.dataUpdatedAt).toLocaleTimeString() : "—"}</p><Button variant="ghost" size="icon" aria-label="Refresh control room" title="Refresh control room" disabled={q.isFetching} onClick={() => void q.refetch()}><RefreshCw className="size-4" /></Button></div>
    <dl className="grid grid-cols-2 gap-4 border-b pb-6 md:grid-cols-4">
      <Metric label="Cues completed" value={`${schedule.done} / ${schedule.cues.length}`} />
      <Metric label="Readiness" value={q.data.checklist.length ? `${ready} / ${q.data.checklist.length}` : "Not set"} />
      <Metric label="Open tasks" value={tasksAllowed ? String(tasks.length) : "Restricted"} />
      <Metric label="Guests arrived / expected" value={`${counts.arrived} / ${counts.total}`} />
    </dl>
    <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="min-w-0"><h2 className="mb-3 text-base font-semibold">Run of show · {formatDate(day)}</h2>
        {schedule.next && <p className="mb-4 border-l-2 border-champagne bg-champagne-soft p-3 text-sm">Next unfinished: <strong>{schedule.next.cue_time.slice(0, 5)} · {schedule.next.title}</strong></p>}
        {!schedule.cues.length ? <p className="text-sm text-muted-foreground">No cues scheduled for this date.</p> : <ol className="divide-y">{schedule.cues.map((r) => <li key={r.id} className="grid grid-cols-[auto_3rem_minmax(0,1fr)] gap-3 py-4"><Checkbox aria-label={`Mark ${r.title} done`} checked={r.is_done} disabled={!can("events", "edit") || toggle.isPending} onCheckedChange={(v) => toggle.mutate({ id: r.id, done: v === true })} /><span className="font-mono text-sm">{r.cue_time.slice(0, 5)}</span><div className="min-w-0"><p className={`break-words text-sm font-medium ${r.is_done ? "text-muted-foreground line-through" : ""}`}>{r.title}</p><p className="mt-1 text-xs text-muted-foreground">{r.owner?.full_name ?? "Unassigned"}{r.duration_min ? ` · ${r.duration_min} min` : ""}</p>{r.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{r.notes}</p>}</div></li>)}</ol>}
      </section>
      <div className="grid content-start gap-7">
        <section><h2 className="mb-3 text-base font-semibold">Needs attention</h2>{!tasksAllowed ? <p className="text-sm text-muted-foreground">Your role does not have access to tasks.</p> : !tasks.length ? <p className="text-sm text-muted-foreground">No open tasks.</p> : <ul className="divide-y">{tasks.map((r) => <li key={r.id} className="py-3"><p className="break-words text-sm font-medium">{r.title}</p><div className="mt-2 flex flex-wrap gap-2"><Pill tone={r.status === "blocked" ? "danger" : "neutral"}>{r.status.replaceAll("_", " ")}</Pill>{r.overdue && <Pill tone="warning">Overdue</Pill>}{r.due_date && <span className="text-xs text-muted-foreground">{formatDate(r.due_date)}</span>}</div></li>)}</ul>}</section>
        <section><h2 className="mb-3 text-base font-semibold">Readiness remaining</h2>{!q.data.checklist.length ? <p className="text-sm text-muted-foreground">Readiness checklist not set.</p> : ready === q.data.checklist.length ? <p className="text-sm text-success">All readiness items complete.</p> : <ul className="grid gap-2">{q.data.checklist.filter((r) => !r.done_at).map((r) => <li key={r.id} className="break-words border-l-2 border-warning pl-3 text-sm">{r.title}</li>)}</ul>}</section>
        <Button variant="outline" asChild><Link to="/app/guests" search={{ event: eventId }}>Guest check-in <ArrowUpRight className="size-4" /></Link></Button>
      </div>
    </div>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-2 break-words text-2xl font-semibold tabular-nums">{value}</dd></div>;
}
