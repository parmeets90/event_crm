import { useToday } from "@/lib/use-today";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { formatDistanceToNow } from "date-fns";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, Bell, CalendarCheck2, CalendarDays, ListChecks, Plus, Radio, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, ErrorNote, PageHeader, Pill, eventTone } from "@/components/app/ui";
import { useQuickCreate } from "@/components/app/quick-create";
import { useOrg } from "@/lib/org";
import { summarize } from "@/lib/dashboard";
import { formatCompactMoney, formatDate, formatMoney } from "@/lib/format";
import { EVENT_STATUSES, labelOf } from "@/lib/constants";

export const Route = createFileRoute("/_authenticated/app/")({
  component: Dashboard,
});

const SHORTCUTS = [
  { label: "Today's alerts", to: "/app/notifications", icon: Bell },
  { label: "Calendar", to: "/app/calendar", icon: CalendarDays },
  { label: "Control Room", to: "/app/control-room", icon: Radio },
  { label: "Ask the assistant", to: "/app/assistant", icon: Sparkles },
] as const;

function Dashboard() {
  const { orgId, orgName, userId, currency, can } = useOrg();
  const quick = useQuickCreate();
  const today = useToday();
  const q = useQuery({
    queryKey: ["dashboard", orgId],
    queryFn: async () => {
      const [events, leads, tasks, activity] = await Promise.all([
        can("events", "view") ? supabase.from("events").select("id, name, status, start_date, estimated_revenue, actual_expenses, estimated_expenses, budget").eq("organization_id", orgId) : Promise.resolve({ data: [], error: null }),
        can("leads", "view") ? supabase.from("leads").select("stage, created_at").eq("organization_id", orgId) : Promise.resolve({ data: [], error: null }),
        supabase.from("tasks").select("id, title, due_date, status, priority").eq("organization_id", orgId).eq("assigned_to", userId).not("status", "in", "(completed,cancelled)").order("due_date", { ascending: true, nullsFirst: false }).limit(6),
        supabase.from("activity_logs").select("id, summary, created_at").eq("organization_id", orgId).order("created_at", { ascending: false }).limit(8),
      ]);
      for (const r of [events, leads, tasks, activity]) if (r.error) throw r.error;
      return { events: events.data ?? [], leads: leads.data ?? [], tasks: tasks.data ?? [], activity: activity.data ?? [] };
    },
  });

  const s = useMemo(() => (q.data ? summarize(q.data.events, q.data.leads, new Date(today + "T12:00:00")) : null), [q.data, today]);
  const upcoming = useMemo(() => {
    return (q.data?.events ?? []).filter((e) => e.start_date >= today && !["cancelled", "archived", "completed"].includes(e.status)).toSorted((a, b) => a.start_date.localeCompare(b.start_date)).slice(0, 5);
  }, [q.data, today]);

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`Overview of ${orgName}`} actions={
        <div className="flex flex-wrap gap-2">
          {can("leads", "create") && <Button variant="outline" size="sm" onClick={() => quick("lead")}><Plus className="size-4" /> New lead</Button>}
          {can("events", "create") && <Button size="sm" onClick={() => quick("event")}><Plus className="size-4" /> New event</Button>}
        </div>
      } />
      <nav aria-label="Shortcuts" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {SHORTCUTS.map((x) => (
          <Link key={x.to} to={x.to} className="flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:border-ring/60 hover:text-foreground">
            <x.icon className="size-4" /> {x.label}
          </Link>
        ))}
      </nav>
      {q.isError && <ErrorNote error={q.error} />}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {s ? (
          <>
            <Stat label="Estimated revenue" value={formatCompactMoney(s.estRevenue, currency)} hint="From active & completed events" />
            <Stat label="Actual expenses" value={formatCompactMoney(s.actualExpenses, currency)} hint={s.overBudget ? `${s.overBudget} event(s) over budget` : "Recorded on events"} warn={s.overBudget > 0} />
            <Stat label="Active events" value={String(s.activeEvents)} hint={`${s.upcomingEvents} upcoming · ${s.completedEvents} completed`} />
            <Stat label="Lead conversion" value={s.conversionRate === null ? "—" : `${s.conversionRate}%`} hint={`${s.newLeads} new this month · ${s.openLeads} open`} />
          </>
        ) : Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-[108px] rounded-xl" />)}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card title="Revenue vs expenses (by event month)">
          {s ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={s.monthly} barGap={4}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" tickLine={false} axisLine={false} fontSize={12} stroke="var(--muted-foreground)" />
                  <YAxis tickLine={false} axisLine={false} fontSize={12} width={60} stroke="var(--muted-foreground)" tickFormatter={(v: number) => formatCompactMoney(v, currency)} />
                  <Tooltip cursor={{ fill: "var(--muted)" }} formatter={(v: number) => formatMoney(v, currency)} contentStyle={{ borderRadius: 8, border: "1px solid var(--border)", fontSize: 12 }} />
                  <Bar dataKey="revenue" name="Est. revenue" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="expenses" name="Actual expenses" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <Skeleton className="h-64" />}
          <p className="mt-3 text-xs text-muted-foreground">Estimated revenue and recorded expenses on each event. For invoiced and received money, see <Link to="/app/analytics" className="underline underline-offset-2 hover:text-foreground">Analytics</Link>.</p>
        </Card>
        <Card title="Recent activity">
          {!q.data ? <Skeleton className="h-48" /> : q.data.activity.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Activity from your team appears here.</p>
          ) : (
            <ul className="grid gap-3.5">
              {q.data.activity.map((a) => (
                <li key={a.id} className="grid grid-cols-[8px_minmax(0,1fr)] gap-3">
                  <span className="mt-1.5 size-2 rounded-full bg-champagne" />
                  <div className="min-w-0">
                    <p className="truncate text-sm">{a.summary}</p>
                    <p className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Upcoming events" action={<Link to="/app/events" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">All events <ArrowUpRight className="size-3" /></Link>}>
          {!q.data ? <Skeleton className="h-40" /> : upcoming.length === 0 ? (
            <EmptyState icon={CalendarCheck2} title="No upcoming events" body="Create an event or convert a won lead." action={<Button size="sm" onClick={() => quick("event")}>New event</Button>} />
          ) : (
            <ul className="-my-2 divide-y">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <Link to="/app/events/$eventId" params={{ eventId: e.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 hover:opacity-80">
                    <div className="min-w-0"><p className="truncate text-sm font-medium">{e.name}</p><p className="text-xs text-muted-foreground">{formatDate(e.start_date, "EEE, d MMM yyyy")}</p></div>
                    <Pill tone={eventTone(e.status)}>{labelOf(EVENT_STATUSES, e.status)}</Pill>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="My open tasks" action={<Link to="/app/tasks" className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">All tasks <ArrowUpRight className="size-3" /></Link>}>
          {!q.data ? <Skeleton className="h-40" /> : q.data.tasks.length === 0 ? (
            <EmptyState icon={ListChecks} title="You're all caught up" body="Tasks assigned to you will show here." />
          ) : (
            <ul className="-my-2 divide-y">
              {q.data.tasks.map((t) => (
                <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                  <p className="truncate text-sm">{t.title}</p>
                  <span className="text-xs text-muted-foreground">{t.due_date ? formatDate(t.due_date, "d MMM") : "No date"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, hint, warn }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border bg-card p-4 sm:p-5">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-[28px]">{value}</p>
      <p className={warn ? "mt-1 truncate text-xs text-warning" : "mt-1 truncate text-xs text-muted-foreground"}>{hint}</p>
    </div>
  );
}
