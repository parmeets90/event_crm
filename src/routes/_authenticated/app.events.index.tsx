import { useToday } from "@/lib/use-today";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { PartyPopper, Plus, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote, PageHeader, Pill, eventTone } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useQuickCreate } from "@/components/app/quick-create";
import { useOrg } from "@/lib/org";
import { EVENT_STATUSES, labelOf } from "@/lib/constants";
import { code, formatCompactMoney, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/events/")({
  validateSearch: z.object({ q: z.string().optional(), status: z.string().optional(), when: z.string().optional() }),
  component: EventsPage,
});

function EventsPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const { orgId, can, currency } = useOrg();
  const quick = useQuickCreate();
  const q = useQuery({
    queryKey: ["events", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("*, client:clients(full_name), manager:profiles!events_manager_id_fkey(full_name)").eq("organization_id", orgId).order("start_date", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });
  const when = s.when ?? "upcoming";
  const today = useToday();
  const rows = useMemo(() => {
    const t = (s.q ?? "").toLowerCase();
    const list = (q.data ?? []).filter((e) =>
      (!s.status || e.status === s.status) &&
      (!t || [e.name, e.venue, e.location, e.client?.full_name].some((v) => v?.toLowerCase().includes(t))) &&
      (when === "all" ? true : when === "past" ? e.end_date < today : e.end_date >= today));
    return when === "past" ? list.toReversed() : list;
  }, [q.data, s.q, s.status, when, today]);

  return (
    <>
      <PageHeader title="Events & projects" subtitle="Every confirmed booking, from planning to closure." actions={can("events", "create") && <Button size="sm" onClick={() => quick("event")}><Plus className="size-4" /> New event</Button>} />
      <div className="mb-4 grid gap-2 sm:flex sm:items-center">
        <div className="flex rounded-md border bg-card p-0.5">
          {(["upcoming", "past", "all"] as const).map((w) => (
            <Button key={w} size="sm" variant={when === w ? "secondary" : "ghost"} className="h-7 flex-1 capitalize" onClick={() => void navigate({ search: (p) => ({ ...p, when: w }) })}>{w}</Button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="bg-card pl-9" placeholder="Search events…" defaultValue={s.q ?? ""} onChange={(e) => { const v = e.target.value; void navigate({ search: (p) => ({ ...p, q: v || undefined }), replace: true }); }} />
        </div>
        <div className="sm:w-48"><NativeSelect value={s.status ?? ""} placeholder="All statuses" options={EVENT_STATUSES} aria-label="Status" onChange={(e) => { const v = e.target.value; void navigate({ search: (p) => ({ ...p, status: v || undefined }) }); }} /></div>
      </div>
      {q.isError && <ErrorNote error={q.error} />}
      {q.isPending ? <Skeleton className="h-96 rounded-xl" /> : (q.data ?? []).length === 0 ? (
        <EmptyState icon={PartyPopper} title="No events yet" body="Create an event, or convert a won lead to start planning." action={can("events", "create") && <Button onClick={() => quick("event")}>Create event</Button>} />
      ) : rows.length === 0 ? <p className="rounded-xl border bg-card py-12 text-center text-sm text-muted-foreground">No events match.</p> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((e) => {
            const d = new Date(e.start_date + "T00:00:00");
            return (
              <Link key={e.id} to="/app/events/$eventId" params={{ eventId: e.id }} className="group grid grid-cols-[56px_minmax(0,1fr)] gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-ring/60">
                <div className="flex h-16 flex-col items-center justify-center rounded-lg bg-muted">
                  <span className="text-[11px] font-medium uppercase text-muted-foreground">{d.toLocaleString("en-IN", { month: "short" })}</span>
                  <span className="font-display text-xl font-semibold leading-none">{d.getDate()}</span>
                </div>
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-medium group-hover:underline">{e.name}</p>
                    <Pill tone={eventTone(e.status)}>{labelOf(EVENT_STATUSES, e.status)}</Pill>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">{code("E", e.event_number)} · {e.client?.full_name ?? "No client"}</p>
                  <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="truncate">{e.venue ?? e.location ?? "Venue TBD"}{e.end_date !== e.start_date ? ` · until ${formatDate(e.end_date, "d MMM")}` : ""}</span>
                    <span className="shrink-0 font-medium text-foreground">{formatCompactMoney(e.estimated_revenue, currency)}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
