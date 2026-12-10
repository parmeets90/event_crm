import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { LineChart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, EmptyState, ErrorNote, PageHeader } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { formatMoney } from "@/lib/format";
import { averageGuests, byCategory, eventProfit } from "@/lib/analytics";

const day = /^\d{4}-\d{2}-\d{2}$/;

export const Route = createFileRoute("/_authenticated/app/analytics")({
  validateSearch: z.object({ from: z.string().optional(), to: z.string().optional() }),
  head: () => ({ meta: [
    { title: "Analytics · EventFlow" },
    { name: "description", content: "Event-by-event margins, category performance and guest numbers." },
  ] }),
  component: AnalyticsPage,
});

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function AnalyticsPage() {
  const { orgId, can, currency } = useOrg();
  const today = useToday();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const from = search.from && day.test(search.from) ? search.from : `${today.slice(0, 4)}-01-01`;
  const to = search.to && day.test(search.to) && search.to >= from ? search.to : `${today.slice(0, 4)}-12-31`;
  const seeEvents = can("events", "view");
  const seeFinance = can("finance", "view");

  const q = useQuery({
    queryKey: ["analytics", orgId, from, to, seeFinance],
    queryFn: async () => {
      const ev = await supabase.from("events").select("id, name, start_date, status, category, guest_count, budget").eq("organization_id", orgId).gte("start_date", from).lte("start_date", to).neq("status", "cancelled").order("start_date").limit(500);
      if (ev.error) throw ev.error;
      const events = ev.data ?? [];
      const ids = events.map((e) => e.id);
      if (!seeFinance || ids.length === 0) return eventProfit(events, [], [], []);
      const [inv, pay, exp] = await Promise.all([
        supabase.from("invoices").select("event_id, total, status").eq("organization_id", orgId).in("event_id", ids),
        supabase.from("payments").select("event_id, amount").eq("organization_id", orgId).in("event_id", ids),
        supabase.from("expenses").select("event_id, amount").eq("organization_id", orgId).in("event_id", ids),
      ]);
      for (const r of [inv, pay, exp]) if (r.error) throw r.error;
      return eventProfit(events, inv.data ?? [], pay.data ?? [], exp.data ?? []);
    },
    enabled: seeEvents,
  });

  const setRange = (next: { from?: string; to?: string }) => { void navigate({ search: (prev) => ({ ...prev, ...next }) }); };
  const rows = q.data ?? [];
  const cats = byCategory(rows);
  const received = rows.reduce((s, r) => s + r.received, 0);
  const margin = rows.reduce((s, r) => s + r.margin, 0);
  const guests = averageGuests(rows);

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics" subtitle="How your events perform, by event and by category. Events are counted by start date; cancelled events are left out." />
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><Label htmlFor="an-from">Events starting from</Label><Input id="an-from" type="date" value={from} max={to} onChange={(e) => { if (e.target.value) setRange({ from: e.target.value }); }} /></div>
        <div className="space-y-1"><Label htmlFor="an-to">To</Label><Input id="an-to" type="date" value={to} min={from} onChange={(e) => { if (e.target.value) setRange({ to: e.target.value }); }} /></div>
      </div>
      {!seeEvents ? <EmptyState icon={LineChart} title="No analytics access" body="Your role can't view events." /> :
        q.error ? <ErrorNote error={q.error} /> : !q.data ? <Skeleton className="h-40" /> :
        rows.length === 0 ? <EmptyState icon={LineChart} title="No events in this period" body="Change the dates to see events from another period." /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="Events" value={String(rows.length)} />
            <Metric label="Average guests" value={guests === null ? "—" : String(guests)} hint="Events with a guest count" />
            {seeFinance && <Metric label="Received" value={formatMoney(received, currency)} hint="All payments recorded for these events" />}
            {seeFinance && <Metric label="Margin" value={formatMoney(margin, currency)} hint={received > 0 ? `${Math.round((margin / received) * 1000) / 10}% of money received` : "Received minus recorded costs"} />}
          </div>
          <Card title="By category">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 font-medium">Category</th><th className="py-1 text-right font-medium">Events</th>{seeFinance && <><th className="py-1 text-right font-medium">Received</th><th className="py-1 text-right font-medium">Margin</th></>}</tr></thead>
              <tbody>{cats.map((c) => (
                <tr key={c.category} className="border-t"><td className="py-2">{c.category}</td><td className="py-2 text-right tabular-nums">{c.events}</td>
                  {seeFinance && <><td className="py-2 text-right tabular-nums">{formatMoney(c.received, currency)}</td><td className="py-2 text-right tabular-nums">{formatMoney(c.margin, currency)}</td></>}</tr>
              ))}</tbody>
            </table>
          </Card>
          {seeFinance && (
            <Card title="Event margins">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 font-medium">Event</th><th className="py-1 text-right font-medium">Invoiced</th><th className="py-1 text-right font-medium">Received</th><th className="py-1 text-right font-medium">Costs</th><th className="py-1 text-right font-medium">Margin</th></tr></thead>
                  <tbody>{rows.toSorted((a, b) => b.margin - a.margin).map((r) => (
                    <tr key={r.id} className="border-t">
                      <td className="py-2"><Link to="/app/events/$eventId" params={{ eventId: r.id }} className="font-medium hover:underline">{r.name}</Link><span className="block text-xs text-muted-foreground">{r.start_date}</span></td>
                      <td className="py-2 text-right tabular-nums">{formatMoney(r.invoiced, currency)}</td>
                      <td className="py-2 text-right tabular-nums">{formatMoney(r.received, currency)}</td>
                      <td className="py-2 text-right tabular-nums">{formatMoney(r.costs, currency)}</td>
                      <td className={`py-2 text-right tabular-nums ${r.margin < 0 ? "text-[#D64A4A]" : ""}`}>{formatMoney(r.margin, currency)}{r.marginPct !== null && <span className="block text-xs text-muted-foreground">{r.marginPct}%</span>}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Margin = payments received minus recorded expenses. Costs not entered as expenses aren't included.</p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
