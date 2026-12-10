import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { formatDate, formatMoney } from "@/lib/format";
import { followUpAlerts, paymentAlerts, repairAlerts, sortAlerts, taskAlerts, type Alert } from "@/lib/alerts";

export const Route = createFileRoute("/_authenticated/app/notifications")({
  head: () => ({ meta: [
    { title: "Notifications · EventFlow" },
    { name: "description", content: "Overdue tasks, missed follow-ups, late payments and repairs that need attention." },
  ] }),
  component: NotificationsPage,
});

const KIND_LABEL: Record<Alert["kind"], string> = { task: "Task", follow_up: "Follow-up", payment: "Payment", repair: "Repair" };

function AlertLink({ alert, children }: { alert: Alert; children: React.ReactNode }) {
  const cls = "font-medium hover:underline";
  if (alert.kind === "follow_up") return <Link to="/app/leads/$leadId" params={{ leadId: alert.id }} className={cls}>{children}</Link>;
  if (alert.kind === "payment") return <Link to="/app/payments" className={cls}>{children}</Link>;
  if (alert.kind === "repair") return <Link to="/app/maintenance" className={cls}>{children}</Link>;
  return <Link to="/app/tasks" className={cls}>{children}</Link>;
}

function NotificationsPage() {
  const { orgId, can, currency } = useOrg();
  const today = useToday();
  const areas = { tasks: can("tasks", "view"), leads: can("leads", "view"), finance: can("finance", "view"), inventory: can("inventory", "view") };
  const q = useQuery({
    queryKey: ["notifications", orgId, today, areas],
    queryFn: async () => {
      const out: Alert[] = [];
      if (areas.tasks) {
        const r = await supabase.from("tasks").select("id, title, status, due_date").eq("organization_id", orgId).lte("due_date", today);
        if (r.error) throw r.error; out.push(...taskAlerts(r.data ?? [], today));
      }
      if (areas.leads) {
        const r = await supabase.from("leads").select("id, contact_name, stage, next_follow_up_at").eq("organization_id", orgId).lte("next_follow_up_at", `${today}T23:59:59.999Z`);
        if (r.error) throw r.error; out.push(...followUpAlerts(r.data ?? [], today));
      }
      if (areas.finance) {
        const [m, p] = await Promise.all([
          supabase.from("payment_milestones").select("id, title, amount, due_date").eq("organization_id", orgId).lt("due_date", today),
          supabase.from("payments").select("milestone_id, amount").eq("organization_id", orgId).not("milestone_id", "is", null),
        ]);
        if (m.error) throw m.error; if (p.error) throw p.error;
        const paid = new Map<string, number>();
        for (const x of p.data ?? []) if (x.milestone_id) paid.set(x.milestone_id, (paid.get(x.milestone_id) ?? 0) + x.amount);
        out.push(...paymentAlerts((m.data ?? []).map((x) => ({ ...x, paid: paid.get(x.id) ?? 0 })), today).map((a) => ({ ...a, detail: `Balance ${formatMoney(Number(a.detail.slice(8)), currency)}` })));
      }
      if (areas.inventory) {
        const r = await supabase.from("maintenance_records").select("id, issue, status, expected_back").eq("organization_id", orgId).eq("status", "in_repair");
        if (r.error) throw r.error; out.push(...repairAlerts(r.data ?? [], today));
      }
      return sortAlerts(out);
    },
    refetchInterval: 60_000,
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Notifications" subtitle="Things in this workspace that are due or late, worked out from your records. Nothing is sent by email or WhatsApp." />
      {q.error ? <ErrorNote error={q.error} /> : !q.data ? <Skeleton className="h-40" /> : q.data.length === 0 ? (
        <EmptyState icon={Bell} title="All caught up" body="No overdue tasks, missed follow-ups, late payments or late repairs." />
      ) : (
        <ul className="divide-y rounded-lg border bg-card">
          {q.data.map((a) => (
            <li key={`${a.kind}-${a.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2"><Pill tone="neutral">{KIND_LABEL[a.kind]}</Pill><AlertLink alert={a}><span className="truncate">{a.title}</span></AlertLink></div>
                <p className="mt-1 text-xs text-muted-foreground">{a.detail} · {formatDate(a.date)}</p>
              </div>
              <Pill tone={a.overdue ? "danger" : "warning"} className="shrink-0">{a.overdue ? "Overdue" : "Today"}</Pill>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
