import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { useMembers, useOrg } from "@/lib/org";
import { formatDate, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/settings/billing")({
  component: Billing,
});

const FEATURE_LABELS: Record<string, string> = {
  crm: "CRM", leads: "Leads", clients: "Clients", events: "Events", tasks: "Tasks", basic_reports: "Basic reports", quotations: "Quotations",
  finance: "Finance", vendors: "Vendors", inventory: "Inventory", automation: "Automation", client_portal: "Client portal", staff: "Staff management",
  advanced_reports: "Advanced reports", ai: "AI assistant", multi_branch: "Multi-branch", white_label: "White-label", custom_permissions: "Custom permissions",
};

function Billing() {
  const { orgId } = useOrg();
  const members = useMembers();
  const q = useQuery({
    queryKey: ["billing", orgId],
    queryFn: async () => {
      const [plans, sub] = await Promise.all([
        supabase.from("subscription_plans").select("*").order("sort_order"),
        supabase.from("subscriptions").select("*").eq("organization_id", orgId).single(),
      ]);
      if (plans.error) throw plans.error;
      if (sub.error) throw sub.error;
      return { plans: plans.data ?? [], sub: sub.data };
    },
  });
  if (q.isError) return <ErrorNote error={q.error} />;
  if (q.isPending) return <Skeleton className="h-96" />;
  const { plans, sub } = q.data;
  const current = plans.find((p) => p.id === sub.plan_id);
  const seats = members.data?.length ?? 0;
  return (
    <>
      <PageHeader title="Subscription & billing" subtitle="Your plan, usage and available upgrades." />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5"><p className="text-xs text-muted-foreground">Current plan</p><p className="mt-1 font-display text-xl font-semibold">{current?.name}</p><Pill tone="gold" className="mt-2 capitalize">{sub.status}</Pill></div>
        <div className="rounded-xl border bg-card p-5"><p className="text-xs text-muted-foreground">Seats used</p><p className="mt-1 font-display text-xl font-semibold">{seats}{current?.max_users ? ` / ${current.max_users}` : ""}</p>
          {current?.max_users && <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-champagne" style={{ width: `${Math.min(100, (seats / current.max_users) * 100)}%` }} /></div>}</div>
        <div className="rounded-xl border bg-card p-5"><p className="text-xs text-muted-foreground">Trial ends</p><p className="mt-1 font-display text-xl font-semibold">{sub.trial_ends_at ? formatDate(sub.trial_ends_at.slice(0, 10)) : "—"}</p></div>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => (
          <div key={p.id} className={cn("flex flex-col rounded-xl border bg-card p-5", p.id === sub.plan_id && "border-primary ring-1 ring-primary")}>
            <p className="font-display text-lg font-semibold">{p.name}</p>
            <p className="mt-1"><span className="font-display text-2xl font-semibold">{formatMoney(p.price_monthly)}</span><span className="text-sm text-muted-foreground"> / month</span></p>
            <p className="mt-1 text-xs text-muted-foreground">{p.max_users ? `Up to ${p.max_users} users` : "Unlimited users"}</p>
            <ul className="mt-4 grid gap-1.5 text-sm">{p.features.map((f) => <li key={f} className="flex items-center gap-2"><Check className="size-3.5 text-success" />{FEATURE_LABELS[f] ?? f}</li>)}</ul>
            <div className="mt-auto pt-5">{p.id === sub.plan_id ? <p className="text-center text-sm font-medium">Current plan</p> : <p className="text-center text-xs text-muted-foreground">Online upgrades open once a payment provider is connected.</p>}</div>
          </div>
        ))}
      </div>
    </>
  );
}
