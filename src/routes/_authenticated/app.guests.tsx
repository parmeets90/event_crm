import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorNote, PageHeader } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { GuestList } from "@/components/app/guests/GuestList";
import { useOrg } from "@/lib/org";
import { UserRound } from "lucide-react";

export const Route = createFileRoute("/_authenticated/app/guests")({
  validateSearch: z.object({ event: z.string().optional() }),
  head: () => ({ meta: [
    { title: "Guests · EventFlow" },
    { name: "description", content: "Guest lists, RSVPs and arrivals for each event." },
    { property: "og:title", content: "Guests · EventFlow" },
    { property: "og:description", content: "Manage guest lists, RSVPs and check-ins." },
  ] }),
  component: GuestsPage,
});

function GuestsPage() {
  const { orgId, can } = useOrg();
  const { event } = Route.useSearch();
  const navigate = Route.useNavigate();
  const events = useQuery({
    queryKey: ["events", orgId, "guest-picker"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("id, name, start_date").eq("organization_id", orgId).order("start_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: can("events", "view"),
  });
  const list = events.data ?? [];
  const selected = event && list.some((e) => e.id === event) ? event : list[0]?.id;
  return <>
    <PageHeader title="Guests" subtitle="Guest lists, RSVPs and arrivals, event by event." />
    {!can("events", "view") ? <p className="text-sm text-muted-foreground">Your role does not have access to events.</p> : events.isError ? <ErrorNote error={events.error} /> : events.isPending ? <Skeleton className="h-40" /> : !selected ? <EmptyState icon={UserRound} title="No events yet" body="Create an event first, then build its guest list." /> : <div className="grid gap-5">
      <div className="w-full sm:w-80"><NativeSelect aria-label="Guest list event" value={selected} options={list.map((e) => ({ value: e.id, label: e.name }))} onChange={(e) => void navigate({ to: ".", search: { event: e.target.value } })} /></div>
      <GuestList key={selected} eventId={selected} />
    </div>}
  </>;
}
