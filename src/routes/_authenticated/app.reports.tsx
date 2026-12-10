import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, EmptyState, ErrorNote, PageHeader } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { formatMoney } from "@/lib/format";
import { LEAD_SOURCES } from "@/lib/constants";
import { bySource, inRange, isBilled, leadFunnel, monthly, sum } from "@/lib/reports";

const day = /^\d{4}-\d{2}-\d{2}$/;

export const Route = createFileRoute("/_authenticated/app/reports")({
  validateSearch: z.object({ from: z.string().optional(), to: z.string().optional() }),
  head: () => ({ meta: [
    { title: "Reports · EventFlow" },
    { name: "description", content: "Sales, billing, collections and cost reports for your event business." },
    { property: "og:title", content: "Reports · EventFlow" },
    { property: "og:description", content: "Lead conversion, invoicing, money received and recorded costs." },
  ] }),
  component: ReportsPage,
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

const sourceLabel = (s: string) => LEAD_SOURCES.find((x) => x.value === s)?.label ?? s;

function ReportsPage() {
  const { orgId, can, currency } = useOrg();
  const today = useToday();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const from = search.from && day.test(search.from) ? search.from : `${today.slice(0, 4)}-01-01`;
  const to = search.to && day.test(search.to) && search.to >= from ? search.to : today;
  const seeLeads = can("leads", "view");
  const seeFinance = can("finance", "view");

  const leads = useQuery({
    queryKey: ["reports", orgId, "leads", from, to],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("stage, source, created_at").eq("organization_id", orgId).gte("created_at", from).lte("created_at", `${to}T23:59:59.999Z`);
      if (error) throw error;
      return data ?? [];
    },
    enabled: seeLeads,
  });
  const money = useQuery({
    queryKey: ["reports", orgId, "money", from, to],
    queryFn: async () => {
      const [inv, pay, exp] = await Promise.all([
        supabase.from("invoices").select("status, total, issue_date").eq("organization_id", orgId).gte("issue_date", from).lte("issue_date", to),
        supabase.from("payments").select("amount, payment_date").eq("organization_id", orgId).gte("payment_date", from).lte("payment_date", to),
        supabase.from("expenses").select("amount, expense_date").eq("organization_id", orgId).gte("expense_date", from).lte("expense_date", to),
      ]);
      for (const r of [inv, pay, exp]) if (r.error) throw r.error;
      return {
        billed: (inv.data ?? []).filter((i) => i.issue_date && isBilled(i.status) && inRange(i.issue_date, from, to)).map((i) => ({ date: i.issue_date ?? "", amount: i.total })),
        received: (pay.data ?? []).map((p) => ({ date: p.payment_date, amount: p.amount })),
        spent: (exp.data ?? []).map((e) => ({ date: e.expense_date, amount: e.amount })),
      };
    },
    enabled: seeFinance,
  });

  const setRange = (next: { from?: string; to?: string }) => { void navigate({ search: (prev) => ({ ...prev, ...next }) }); };
  const funnel = leadFunnel(leads.data ?? []);
  const sources = bySource(leads.data ?? []);
  const months = money.data ? monthly(money.data.received, money.data.spent, from, to) : [];
  const peak = Math.max(1, ...months.flatMap((m) => [m.received, m.spent]));

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" subtitle="Figures from the leads, invoices, payments and costs recorded in this workspace." />
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><Label htmlFor="rep-from">From</Label><Input id="rep-from" type="date" value={from} max={to} onChange={(e) => { if (e.target.value) setRange({ from: e.target.value }); }} /></div>
        <div className="space-y-1"><Label htmlFor="rep-to">To</Label><Input id="rep-to" type="date" value={to} min={from} onChange={(e) => { if (e.target.value) setRange({ to: e.target.value }); }} /></div>
      </div>
      {!seeLeads && !seeFinance && <EmptyState icon={BarChart3} title="No report access" body="Your role can't view leads or finance, so there's nothing to report here." />}

      {seeFinance && (
        <Card title="Money">
          {money.error ? <ErrorNote error={money.error} /> : !money.data ? <Skeleton className="h-24" /> : (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Metric label="Invoiced" value={formatMoney(sum(money.data.billed), currency)} hint="Issued invoices, excluding drafts and cancelled" />
                <Metric label="Received" value={formatMoney(sum(money.data.received), currency)} hint="Payments recorded in this period" />
                <Metric label="Recorded costs" value={formatMoney(sum(money.data.spent), currency)} hint="Expense records in this period" />
                <Metric label="Received minus costs" value={formatMoney(sum(money.data.received) - sum(money.data.spent), currency)} />
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">By month</p>
                <div className="space-y-2">
                  {months.map((m) => (
                    <div key={m.month} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-3 text-xs">
                      <span className="text-muted-foreground">{m.month}</span>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2"><div className="h-2 rounded-sm bg-[#16845B]" style={{ width: `${(m.received / peak) * 100}%` }} /><span className="shrink-0 tabular-nums">{formatMoney(m.received, currency)} in</span></div>
                        <div className="flex items-center gap-2"><div className="h-2 rounded-sm bg-[#D6B779]" style={{ width: `${(m.spent / peak) * 100}%` }} /><span className="shrink-0 tabular-nums">{formatMoney(m.spent, currency)} costs</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {seeLeads && (
        <Card title="Leads">
          {leads.error ? <ErrorNote error={leads.error} /> : !leads.data ? <Skeleton className="h-24" /> : (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Metric label="New leads" value={String(funnel.total)} />
                <Metric label="Won" value={String(funnel.won)} />
                <Metric label="Lost" value={String(funnel.lost)} />
                <Metric label="Win rate" value={funnel.winRate === null ? "—" : `${funnel.winRate}%`} hint="Won out of won + lost" />
              </div>
              {sources.length === 0 ? <p className="text-sm text-muted-foreground">No leads were added in this period.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1 font-medium">Source</th><th className="py-1 text-right font-medium">Leads</th><th className="py-1 text-right font-medium">Won</th></tr></thead>
                  <tbody>{sources.map((s) => <tr key={s.source} className="border-t"><td className="py-2">{sourceLabel(s.source)}</td><td className="py-2 text-right tabular-nums">{s.leads}</td><td className="py-2 text-right tabular-nums">{s.won}</td></tr>)}</tbody>
                </table>
              )}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
