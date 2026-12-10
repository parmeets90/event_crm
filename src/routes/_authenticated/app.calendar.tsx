import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { addMonths, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorNote, PageHeader } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { coversDay, monthGrid } from "@/lib/calendar";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/calendar")({
  validateSearch: z.object({ m: z.string().optional() }),
  head: () => ({ meta: [{ title: "Calendar · EventFlow" }, { name: "description", content: "Events and functions by month." }, { property: "og:title", content: "Calendar · EventFlow" }, { property: "og:description", content: "Events and functions by month." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CalendarPage,
});

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function CalendarPage() {
  const { orgId } = useOrg();
  const today = useToday();
  const search = Route.useSearch();
  const month = search.m && /^\d{4}-\d{2}$/.test(search.m) ? search.m : today.slice(0, 7);
  const days = monthGrid(month);
  const from = days[0] ?? `${month}-01`, to = days.at(-1) ?? `${month}-28`;
  const shift = (n: number) => format(addMonths(parseISO(`${month}-01`), n), "yyyy-MM");

  const q = useQuery({
    queryKey: ["calendar", orgId, from, to],
    queryFn: async () => {
      const [ev, fn] = await Promise.all([
        supabase.from("events").select("id, name, start_date, end_date, status").eq("organization_id", orgId).lte("start_date", to).gte("end_date", from).neq("status", "cancelled").order("start_date"),
        supabase.from("event_functions").select("id, name, function_date, start_time, event_id, event:events(name)").eq("organization_id", orgId).gte("function_date", from).lte("function_date", to).order("start_time", { nullsFirst: true }),
      ]);
      if (ev.error) throw ev.error;
      if (fn.error) throw fn.error;
      return { events: ev.data ?? [], functions: fn.data ?? [] };
    },
  });

  const data = q.data ?? { events: [], functions: [] };
  return (
    <>
      <PageHeader title="Calendar" subtitle="Events and their functions across the month." actions={
        <div className="flex items-center gap-1">
          <Button asChild size="icon" variant="outline" aria-label="Previous month"><Link to="/app/calendar" search={{ m: shift(-1) }}><ChevronLeft className="size-4" /></Link></Button>
          <span className="w-36 text-center font-display text-sm font-semibold">{format(parseISO(`${month}-01`), "MMMM yyyy")}</span>
          <Button asChild size="icon" variant="outline" aria-label="Next month"><Link to="/app/calendar" search={{ m: shift(1) }}><ChevronRight className="size-4" /></Link></Button>
          <Button asChild size="sm" variant="ghost"><Link to="/app/calendar" search={{}}>Today</Link></Button>
        </div>
      } />
      {q.isError && <ErrorNote error={q.error} />}
      {q.isPending ? <Skeleton className="h-[32rem]" /> : (
        <>
          <div className="hidden overflow-hidden rounded-xl border bg-card md:block">
            <div className="grid grid-cols-7 border-b bg-muted/40">{WEEKDAYS.map((w) => <div key={w} className="px-2 py-2 text-xs font-medium text-muted-foreground">{w}</div>)}</div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const evs = data.events.filter((e) => coversDay(e.start_date, e.end_date, d));
                const fns = data.functions.filter((f) => f.function_date === d);
                return (
                  <div key={d} className={cn("min-h-28 min-w-0 border-b border-r p-1.5 [&:nth-child(7n)]:border-r-0", !d.startsWith(month) && "bg-muted/30 text-muted-foreground")}>
                    <p className={cn("mb-1 inline-flex size-6 items-center justify-center rounded-full text-xs", d === today && "bg-primary text-primary-foreground")}>{Number(d.slice(8))}</p>
                    <ul className="grid gap-1">
                      {evs.map((e) => <li key={e.id}><Link to="/app/events/$eventId" params={{ eventId: e.id }} className="block truncate rounded bg-champagne/25 px-1.5 py-0.5 text-xs font-medium hover:bg-champagne/40">{e.name}</Link></li>)}
                      {fns.map((f) => <li key={f.id}><Link to="/app/events/$eventId" params={{ eventId: f.event_id }} className="block truncate rounded border px-1.5 py-0.5 text-xs hover:bg-muted">{f.start_time ? `${f.start_time.slice(0, 5)} ` : ""}{f.name}</Link></li>)}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
          <MobileAgenda month={month} events={data.events} functions={data.functions} />
        </>
      )}
    </>
  );
}

interface AgendaProps {
  month: string;
  events: { id: string; name: string; start_date: string; end_date: string }[];
  functions: { id: string; name: string; function_date: string; start_time: string | null; event_id: string; event: { name: string } | null }[];
}
function MobileAgenda({ month, events, functions }: AgendaProps) {
  const days = monthGrid(month).filter((d) => d.startsWith(month));
  const filled = days.filter((d) => events.some((e) => coversDay(e.start_date, e.end_date, d)) || functions.some((f) => f.function_date === d));
  return (
    <div className="grid gap-3 md:hidden">
      {filled.length === 0 && <p className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">Nothing scheduled this month.</p>}
      {filled.map((d) => (
        <section key={d} className="rounded-xl border bg-card p-3">
          <h2 className="mb-2 text-sm font-semibold">{format(parseISO(d), "EEE, d MMM")}</h2>
          <ul className="grid gap-1.5 text-sm">
            {events.filter((e) => coversDay(e.start_date, e.end_date, d)).map((e) => <li key={e.id}><Link to="/app/events/$eventId" params={{ eventId: e.id }} className="block truncate font-medium hover:underline">{e.name}</Link></li>)}
            {functions.filter((f) => f.function_date === d).map((f) => <li key={f.id} className="truncate text-muted-foreground"><Link to="/app/events/$eventId" params={{ eventId: f.event_id }} className="hover:underline">{f.start_time ? `${f.start_time.slice(0, 5)} · ` : ""}{f.name}{f.event ? ` — ${f.event.name}` : ""}</Link></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
