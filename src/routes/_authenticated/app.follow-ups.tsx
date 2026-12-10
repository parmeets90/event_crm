import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { PhoneCall } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote, PageHeader, Pill, stageTone } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { LEAD_STAGES, labelOf, type LeadStage } from "@/lib/constants";
import { useNowIso } from "@/lib/use-today";

export const Route = createFileRoute("/_authenticated/app/follow-ups")({
  component: FollowUps,
});

function FollowUps() {
  const { orgId } = useOrg();
  const q = useQuery({
    queryKey: ["leads", orgId, "follow-ups"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("id, contact_name, event_title, stage, next_follow_up_at, phone").eq("organization_id", orgId).not("next_follow_up_at", "is", null).not("stage", "in", "(won,lost)").order("next_follow_up_at");
      if (error) throw error;
      return data ?? [];
    },
  });
  const now = useNowIso();
  const overdue = (q.data ?? []).filter((l) => (l.next_follow_up_at ?? "") < now);
  const upcoming = (q.data ?? []).filter((l) => (l.next_follow_up_at ?? "") >= now);
  return (
    <>
      <PageHeader title="Follow-ups" subtitle="Leads with a scheduled next touchpoint." />
      {q.isError && <ErrorNote error={q.error} />}
      {q.isPending ? <Skeleton className="h-64" /> : (q.data ?? []).length === 0 ? (
        <EmptyState icon={PhoneCall} title="No follow-ups scheduled" body="Set a next follow-up on a lead when logging activity." />
      ) : <div className="grid gap-4"><Section title="Overdue" rows={overdue} late /><Section title="Upcoming" rows={upcoming} /></div>}
    </>
  );
}

interface FollowRow { id: string; contact_name: string; event_title: string | null; stage: LeadStage; next_follow_up_at: string | null }

function Section({ title, rows, late }: { title: string; rows: FollowRow[]; late?: boolean }) {
  return (
    <section className="overflow-hidden rounded-xl border bg-card">
      <h2 className="border-b px-5 py-3 text-sm font-semibold">{title} <span className="font-normal text-muted-foreground">{rows.length}</span></h2>
      {rows.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">Nothing here.</p> : (
        <ul className="divide-y">{rows.map((l) => (
          <li key={l.id}><Link to="/app/leads/$leadId" params={{ leadId: l.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 hover:bg-muted/40">
            <span className="min-w-0"><span className="block truncate text-sm font-medium">{l.contact_name}</span><span className="block truncate text-xs text-muted-foreground">{l.event_title ?? "—"} · <Pill tone={stageTone(l.stage)}>{labelOf(LEAD_STAGES, l.stage)}</Pill></span></span>
            <span className={late ? "text-right text-xs text-destructive" : "text-right text-xs text-muted-foreground"}>{l.next_follow_up_at && <>{format(new Date(l.next_follow_up_at), "d MMM, h:mm a")}<br />{formatDistanceToNow(new Date(l.next_follow_up_at), { addSuffix: true })}</>}</span>
          </Link></li>
        ))}</ul>
      )}
    </section>
  );
}
