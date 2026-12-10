import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ListChecks, PartyPopper, Target, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useOrg } from "@/lib/org";

export function GlobalSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { orgId } = useOrg();
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 200);
    return () => clearTimeout(t);
  }, [q]);

  const res = useQuery({
    queryKey: ["search", orgId, debounced],
    enabled: open && debounced.length >= 2,
    queryFn: async () => {
      const term = `%${debounced.replace(/[%,()]/g, "")}%`;
      const [leads, clients, events, tasks] = await Promise.all([
        supabase.from("leads").select("id, contact_name, event_title").eq("organization_id", orgId).or(`contact_name.ilike.${term},event_title.ilike.${term},email.ilike.${term},phone.ilike.${term}`).limit(5),
        supabase.from("clients").select("id, full_name, company_name").eq("organization_id", orgId).or(`full_name.ilike.${term},company_name.ilike.${term},email.ilike.${term},phone.ilike.${term}`).limit(5),
        supabase.from("events").select("id, name, start_date").eq("organization_id", orgId).or(`name.ilike.${term},venue.ilike.${term}`).limit(5),
        supabase.from("tasks").select("id, title").eq("organization_id", orgId).ilike("title", term).limit(5),
      ]);
      return { leads: leads.data ?? [], clients: clients.data ?? [], events: events.data ?? [], tasks: tasks.data ?? [] };
    },
  });

  const go = (fn: () => void) => { onOpenChange(false); setQ(""); fn(); };
  const d = res.data;
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} shouldFilter={false}>
      <CommandInput placeholder="Search records you can access…" value={q} onValueChange={setQ} />
      <CommandList>
        <CommandEmpty>{debounced.length < 2 ? "Type at least 2 characters." : res.isFetching ? "Searching…" : "No matches."}</CommandEmpty>
        {d && d.leads.length > 0 && (
          <CommandGroup heading="Leads">
            {d.leads.map((l) => (
              <CommandItem key={l.id} value={`lead-${l.id}`} onSelect={() => go(() => void navigate({ to: "/app/leads/$leadId", params: { leadId: l.id } }))}>
                <Target /> {l.contact_name}<span className="ml-auto truncate text-xs text-muted-foreground">{l.event_title}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {d && d.clients.length > 0 && (
          <CommandGroup heading="Clients">
            {d.clients.map((c) => (
              <CommandItem key={c.id} value={`client-${c.id}`} onSelect={() => go(() => void navigate({ to: "/app/clients/$clientId", params: { clientId: c.id } }))}>
                <Users /> {c.full_name}<span className="ml-auto truncate text-xs text-muted-foreground">{c.company_name}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {d && d.events.length > 0 && (
          <CommandGroup heading="Events">
            {d.events.map((e) => (
              <CommandItem key={e.id} value={`event-${e.id}`} onSelect={() => go(() => void navigate({ to: "/app/events/$eventId", params: { eventId: e.id } }))}>
                <PartyPopper /> {e.name}<span className="ml-auto text-xs text-muted-foreground">{e.start_date}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {d && d.tasks.length > 0 && (
          <CommandGroup heading="Tasks">
            {d.tasks.map((t) => (
              <CommandItem key={t.id} value={`task-${t.id}`} onSelect={() => go(() => void navigate({ to: "/app/tasks" }))}>
                <ListChecks /> {t.title}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
