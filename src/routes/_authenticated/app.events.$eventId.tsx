import { DocumentLibrary } from "@/components/app/documents/DocumentLibrary";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, Pencil, Plus, Trash2, Workflow } from "lucide-react";
import { ApplyTemplate } from "@/components/app/automation/ApplyTemplate";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, ErrorNote, Pill, eventTone } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { EventForm } from "@/components/app/forms/EventForm";
import { TaskForm } from "@/components/app/forms/TaskForm";
import { TaskList } from "@/components/app/TaskList";
import { FunctionsTab } from "@/components/app/event/FunctionsTab";
import { RunOfShowTab } from "@/components/app/event/RunOfShowTab";
import { MilestonesTab } from "@/components/app/event/MilestonesTab";
import { TimelineTab } from "@/components/app/event/TimelineTab";
import { PortalLinks } from "@/components/app/portal/PortalLinks";
import { ChecklistTab } from "@/components/app/event/ChecklistTab";
import { PaymentSchedule } from "@/components/app/finance/PaymentSchedule";
import { ExpenseLedger } from "@/components/app/finance/ExpenseLedger";
import { VendorBookings } from "@/components/app/vendors/VendorBookings";
import { VenueBookings } from "@/components/app/venues/VenueBookings";
import { StaffAssignments } from "@/components/app/staff/StaffAssignments";
import { GuestList } from "@/components/app/guests/GuestList";
import { Reservations } from "@/components/app/inventory/Reservations";
import { logActivity, useOrg } from "@/lib/org";
import { EVENT_STATUSES, labelOf } from "@/lib/constants";
import { code, formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/events/$eventId")({
  head: () => ({ meta: [
    { title: "Event · EventFlow" },
    { name: "description", content: "Plan event functions, tasks, budgets, payments and readiness." },
    { property: "og:title", content: "Event · EventFlow" },
    { property: "og:description", content: "A complete event operations workspace." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: EventDetail,
});

const TAB_LABELS: Record<string, string> = {
  overview: "Overview", functions: "Functions", "run of show": "Run of show", milestones: "Milestones", timeline: "Timeline",
  tasks: "Tasks", checklists: "Checklists", guests: "Guests", venues: "Venues", budget: "Budget", inventory: "Inventory",
  vendors: "Vendors", staff: "Staff", payments: "Payments", expenses: "Expenses", documents: "Documents", sharing: "Sharing", activity: "Activity",
};

function EventDetail() {
  const { eventId } = Route.useParams();
  const { orgId, userId, can, currency } = useOrg();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [applying, setApplying] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [tab, setTab] = useState("overview");
  const tabs = ["overview", "functions", "run of show", "milestones", "timeline", "tasks", "checklists", "guests", "venues", "budget", ...(can("inventory", "view") ? ["inventory"] : []), ...(can("vendors", "view") ? ["vendors"] : []), ...(can("staff", "view") ? ["staff"] : []), ...(can("finance", "view") ? ["payments", "expenses"] : []), ...(can("documents", "view") ? ["documents"] : []), "sharing", "activity"];

  const ev = useQuery({
    queryKey: ["event", eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*, client:clients(id, full_name, phone), manager:profiles!events_manager_id_fkey(full_name), branch:branches(name)").eq("id", eventId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This event doesn't exist or you don't have access to it.");
      return data;
    },
  });
  const tasks = useQuery({
    queryKey: ["tasks", orgId, "event", eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("tasks").select("id, title, status, priority, due_date, assignee:profiles!tasks_assigned_to_fkey(full_name)").eq("event_id", eventId).order("due_date", { nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const activity = useQuery({
    queryKey: ["activity", orgId, "event", eventId],
    queryFn: async () => (await supabase.from("activity_logs").select("id, summary, created_at").eq("entity_id", eventId).order("created_at", { ascending: false })).data ?? [],
  });

  const setStatus = useMutation({
    mutationFn: async (status: (typeof EVENT_STATUSES)[number]["value"]) => {
      const { error } = await supabase.from("events").update({ status }).eq("id", eventId);
      if (error) throw error;
      await logActivity(orgId, userId, "event", eventId, "status", `Status set to ${labelOf(EVENT_STATUSES, status)}`);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["event", eventId] }); await qc.invalidateQueries({ queryKey: ["events", orgId] }); await qc.invalidateQueries({ queryKey: ["activity", orgId] }); },
    onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("events").delete().eq("id", eventId); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["events", orgId] }); toast.success("Event deleted"); void navigate({ to: "/app/events" }); },
    onError: (e) => toast.error(e.message),
  });

  if (ev.isError) return <ErrorNote error={ev.error} />;
  if (ev.isPending) return <Skeleton className="h-96" />;
  const e = ev.data;
  const t = tasks.data ?? [];
  const doneCount = t.filter((x) => x.status === "completed").length;
  const progress = t.length ? Math.round((doneCount / t.length) * 100) : 0;
  const revenue = e.estimated_revenue, estExp = e.estimated_expenses, actExp = e.actual_expenses, budget = e.budget;

  return (
    <>
      <Link to="/app/events" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Events</Link>
      <div className="mb-6 grid gap-4 lg:flex lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h1 className="truncate text-2xl font-semibold">{e.name}</h1><Pill tone={eventTone(e.status)}>{labelOf(EVENT_STATUSES, e.status)}</Pill></div>
          <p className="mt-1 text-sm text-muted-foreground">{code("E", e.event_number)} · {formatDate(e.start_date, "EEE, d MMM yyyy")}{e.end_date !== e.start_date ? ` – ${formatDate(e.end_date, "d MMM yyyy")}` : ""}{e.category ? ` · ${e.category}` : ""}</p>
        </div>
        {can("events", "edit") && (
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2 sm:flex">
            <div className="w-full sm:w-48"><NativeSelect value={e.status} options={EVENT_STATUSES} aria-label="Event status" onChange={(x) => { const s = EVENT_STATUSES.find((y) => y.value === x.target.value); if (s) setStatus.mutate(s.value); }} /></div>
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" /> Edit</Button>
            {can("events", "delete") && <Button size="icon" variant="ghost" aria-label="Delete event" onClick={() => setDeleting(true)}><Trash2 className="size-4" /></Button>}
          </div>
        )}
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="mb-4 sm:hidden">
          <NativeSelect value={tab} aria-label="Event section" onChange={(x) => setTab(x.target.value)}
            options={tabs.map((k) => ({ value: k, label: TAB_LABELS[k] ?? k }))} />
        </div>
        <div className="mb-4 hidden border-b sm:block">
          <TabsList className="-mb-px h-auto w-full justify-start gap-0 overflow-x-auto bg-transparent p-0">
            {tabs.map((k) => (
              <TabsTrigger key={k} value={k} className="shrink-0 rounded-none border-b-2 border-transparent px-3 pb-2.5 data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:shadow-none">{TAB_LABELS[k] ?? k}</TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card title="Details">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
              <Item label="Client" value={e.client ? <Link to="/app/clients/$clientId" params={{ clientId: e.client.id }} className="hover:underline">{e.client.full_name}</Link> : "—"} />
              <Item label="Project manager" value={e.manager?.full_name ?? "Unassigned"} />
              <Item label="Branch" value={e.branch?.name ?? "—"} />
              <Item label="Venue" value={e.venue ?? "—"} />
              <Item label="Location" value={e.location ?? "—"} />
              <Item label="Guests" value={e.guest_count?.toLocaleString("en-IN") ?? "—"} />
            </dl>
            {e.description && <p className="mt-5 whitespace-pre-wrap border-t pt-4 text-sm">{e.description}</p>}
          </Card>
          <Card title="Progress">
            <p className="font-display text-3xl font-semibold">{progress}%</p>
            <p className="text-xs text-muted-foreground">{doneCount} of {t.length} tasks complete</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-success" style={{ width: `${progress}%` }} /></div>
            <dl className="mt-5 grid gap-2 border-t pt-4 text-sm">
              <div className="flex justify-between"><dt className="text-muted-foreground">Est. revenue</dt><dd>{formatMoney(revenue, currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted-foreground">Expected profit</dt><dd className={revenue - estExp < 0 ? "text-destructive" : undefined}>{formatMoney(revenue - estExp, currency)}</dd></div>
            </dl>
          </Card>
        </TabsContent>
        <TabsContent value="functions"><FunctionsTab eventId={eventId} startDate={e.start_date} /></TabsContent>
        <TabsContent value="run of show"><RunOfShowTab eventId={eventId} startDate={e.start_date} /></TabsContent>
        <TabsContent value="milestones"><MilestonesTab eventId={eventId} /></TabsContent>
        <TabsContent value="timeline"><TimelineTab eventId={eventId} startDate={e.start_date} endDate={e.end_date} /></TabsContent>
        <TabsContent value="checklists"><ChecklistTab eventId={eventId} eventStatus={e.status} /></TabsContent>
        <TabsContent value="tasks">
          <section className="overflow-hidden rounded-xl border bg-card">
            <header className="flex items-center justify-between border-b px-4 py-3"><h2 className="text-sm font-semibold">Tasks</h2>{can("tasks", "create") && <div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setApplying(true)}><Workflow className="size-4" /> Apply template</Button><Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="size-4" /> Add task</Button></div>}</header>
            {tasks.isPending ? <Skeleton className="m-4 h-24" /> : t.length === 0 ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">No tasks for this event yet.</p> : <TaskList tasks={t} />}
          </section>
        </TabsContent>
        <TabsContent value="budget">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Money label="Estimated revenue" v={revenue} c={currency} />
            <Money label="Budget" v={budget} c={currency} />
            <Money label="Estimated expenses" v={estExp} c={currency} />
            <Money label="Actual expenses" v={actExp} c={currency} warn={budget > 0 && actExp > budget} />
            <Money label="Expected profit" v={revenue - estExp} c={currency} warn={revenue - estExp < 0} />
          </div>
          {budget > 0 && (
            <Card className="mt-4" title="Budget utilisation">
              <div className="h-2 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", actExp > budget ? "bg-destructive" : "bg-champagne")} style={{ width: `${Math.min(100, (actExp / budget) * 100)}%` }} /></div>
              <p className="mt-2 text-sm text-muted-foreground">{Math.round((actExp / budget) * 100)}% of budget spent{actExp > budget ? ` — over by ${formatMoney(actExp - budget, currency)}` : ""}.</p>
            </Card>
          )}
          <p className="mt-3 text-xs text-muted-foreground">These figures are entered on the event. Recorded line-item costs are shown separately in Expenses.</p>
        </TabsContent>
        {can("finance", "view") && <TabsContent value="payments"><PaymentSchedule eventId={eventId} /></TabsContent>}
        {can("inventory", "view") && <TabsContent value="inventory"><Reservations eventId={eventId} eventStart={e.start_date} eventEnd={e.end_date} /></TabsContent>}
        {can("vendors", "view") && <TabsContent value="vendors"><VendorBookings eventId={eventId} /></TabsContent>}
        {can("staff", "view") && <TabsContent value="staff"><StaffAssignments eventId={eventId} /></TabsContent>}
        <TabsContent value="guests"><GuestList eventId={eventId} /></TabsContent>
        <TabsContent value="venues"><VenueBookings eventId={eventId} /></TabsContent>
        {can("finance", "view") && <TabsContent value="expenses"><ExpenseLedger eventId={eventId} budget={budget} /></TabsContent>}
        {can("documents", "view") && <TabsContent value="documents"><DocumentLibrary eventId={eventId} /></TabsContent>}
        <TabsContent value="sharing"><PortalLinks eventId={eventId} /></TabsContent>
        <TabsContent value="activity">
          <Card>
            {(activity.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
              <ol className="grid gap-4">{activity.data?.map((a) => <li key={a.id} className="text-sm">{a.summary}<span className="ml-2 text-xs text-muted-foreground">{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</span></li>)}</ol>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader className="px-6 pt-6"><SheetTitle>Edit event</SheetTitle></SheetHeader>
          <div className="px-6 pb-8"><EventForm event={e} onDone={() => setEditing(false)} /></div>
        </SheetContent>
      </Sheet>
      <Sheet open={applying} onOpenChange={setApplying}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader><SheetTitle>Apply a task template</SheetTitle></SheetHeader>
          <div className="px-6 pb-8">{applying && <ApplyTemplate eventId={eventId} eventStart={e.start_date} existingTitles={t.map((x) => x.title)} onDone={() => setApplying(false)} />}</div>
        </SheetContent>
      </Sheet>
      <Sheet open={adding} onOpenChange={setAdding}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader className="px-6 pt-6"><SheetTitle>New task for {e.name}</SheetTitle></SheetHeader>
          <div className="px-6 pb-8"><TaskForm eventId={eventId} onDone={() => setAdding(false)} /></div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete this event?</AlertDialogTitle><AlertDialogDescription>The event and its tasks will be permanently removed.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => del.mutate()}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 truncate text-sm">{value}</dd></div>;
}
function Money({ label, v, c, warn }: { label: string; v: number; c: string; warn?: boolean }) {
  return <div className="min-w-0 rounded-xl border bg-card p-4"><p className="truncate text-xs text-muted-foreground">{label}</p><p className={cn("mt-1 truncate font-display text-lg font-semibold", warn && "text-destructive")}>{formatMoney(v, c)}</p></div>;
}
