import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Crown, Download, Plus, Search, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useQuickCreate } from "@/components/app/quick-create";
import { useOrg } from "@/lib/org";
import { code, initials } from "@/lib/format";
import { downloadText, toCsv } from "@/lib/csv";

export const Route = createFileRoute("/_authenticated/app/clients/")({
  validateSearch: z.object({ q: z.string().optional(), segment: z.string().optional() }),
  component: ClientsPage,
});

function ClientsPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const { orgId, can } = useOrg();
  const quick = useQuickCreate();
  const clients = useQuery({
    queryKey: ["clients", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*, events(id)").eq("organization_id", orgId).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const rows = useMemo(() => {
    const t = (s.q ?? "").toLowerCase();
    return (clients.data ?? []).filter((c) =>
      (!t || [c.full_name, c.company_name, c.email, c.phone].some((v) => v?.toLowerCase().includes(t))) &&
      (s.segment === "vip" ? c.is_vip : s.segment === "repeat" ? c.events.length > 1 : s.segment === "company" ? c.client_type === "company" : true));
  }, [clients.data, s.q, s.segment]);

  return (
    <>
      <PageHeader title="Clients" subtitle="Everyone you've worked with, and everything you've done for them." actions={
        <>
          {can("clients", "export") && <Button size="sm" variant="outline" onClick={() => downloadText("clients.csv", toCsv(rows.map((c) => ({ client_id: code("C", c.client_number), name: c.full_name, company: c.company_name, phone: c.phone, email: c.email, gstin: c.gstin, vip: c.is_vip, events: c.events.length }))))}><Download className="size-4" /> Export</Button>}
          {can("clients", "create") && <Button size="sm" onClick={() => quick("client")}><Plus className="size-4" /> New client</Button>}
        </>
      } />
      <div className="mb-4 grid gap-2 sm:flex">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="bg-card pl-9" placeholder="Search clients…" defaultValue={s.q ?? ""} onChange={(e) => { const v = e.target.value; void navigate({ search: (p) => ({ ...p, q: v || undefined }), replace: true }); }} />
        </div>
        <div className="sm:w-48"><NativeSelect value={s.segment ?? ""} placeholder="All clients" aria-label="Segment" options={[{ value: "vip", label: "VIP" }, { value: "repeat", label: "Repeat clients" }, { value: "company", label: "Companies" }]} onChange={(e) => { const v = e.target.value; void navigate({ search: (p) => ({ ...p, segment: v || undefined }) }); }} /></div>
      </div>
      {clients.isError && <ErrorNote error={clients.error} />}
      {clients.isPending ? <Skeleton className="h-96 rounded-xl" /> : (clients.data ?? []).length === 0 ? (
        <EmptyState icon={Users} title="No clients yet" body="Add a client, or convert a won lead into one." action={can("clients", "create") && <Button onClick={() => quick("client")}>Add a client</Button>} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="hidden md:block">
            <Table>
              <TableHeader><TableRow className="hover:bg-transparent"><TableHead>Client</TableHead><TableHead>Contact</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Events</TableHead></TableRow></TableHeader>
              <TableBody>
                {rows.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link to="/app/clients/$clientId" params={{ clientId: c.id }} className="flex items-center gap-3">
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">{initials(c.full_name)}</span>
                        <span className="min-w-0"><span className="flex items-center gap-1.5 font-medium hover:underline">{c.full_name}{c.is_vip && <Crown className="size-3.5 text-champagne" />}</span><span className="block text-xs text-muted-foreground">{code("C", c.client_number)}{c.company_name ? ` · ${c.company_name}` : ""}</span></span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm"><p>{c.phone ?? "—"}</p><p className="text-xs text-muted-foreground">{c.email}</p></TableCell>
                    <TableCell><Pill>{c.client_type === "company" ? "Company" : "Individual"}</Pill>{c.events.length > 1 && <Pill tone="gold" className="ml-1.5">Repeat</Pill>}</TableCell>
                    <TableCell className="text-right tabular-nums">{c.events.length}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y md:hidden">
            {rows.map((c) => (
              <li key={c.id}><Link to="/app/clients/$clientId" params={{ clientId: c.id }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold">{initials(c.full_name)}</span>
                <span className="min-w-0"><span className="block truncate font-medium">{c.full_name}</span><span className="block truncate text-xs text-muted-foreground">{c.phone ?? c.email ?? "—"}</span></span>
                <span className="text-xs text-muted-foreground">{c.events.length} events</span>
              </Link></li>
            ))}
          </ul>
          {rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No clients match.</p>}
        </div>
      )}
    </>
  );
}
