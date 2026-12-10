import { useToday } from "@/lib/use-today";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Crown, Mail, MessageCircle, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, ErrorNote, Pill, eventTone, stageTone } from "@/components/app/ui";
import { ClientForm } from "@/components/app/forms/ClientForm";
import { useQuickCreate } from "@/components/app/quick-create";
import { useOrg } from "@/lib/org";
import { EVENT_STATUSES, LEAD_STAGES, labelOf } from "@/lib/constants";
import { code, formatDate, formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/clients/$clientId")({
  component: ClientDetail,
});

function ClientDetail() {
  const { clientId } = Route.useParams();
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const quick = useQuickCreate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const today = useToday();
  const q = useQuery({
    queryKey: ["client", clientId],
    queryFn: async () => {
      const { data, error } = await supabase.from("clients").select("*, events(id, name, start_date, status, estimated_revenue), leads(id, lead_number, contact_name, event_title, stage)").eq("id", clientId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This client doesn't exist or you don't have access to it.");
      return data;
    },
  });
  const del = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("clients").delete().eq("id", clientId); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["clients", orgId] }); toast.success("Client deleted"); void navigate({ to: "/app/clients" }); },
    onError: (e) => toast.error(e.message),
  });
  if (q.isError) return <ErrorNote error={q.error} />;
  if (q.isPending) return <Skeleton className="h-96" />;
  const c = q.data;
  const events = c.events.toSorted((a, b) => b.start_date.localeCompare(a.start_date));
  const lifetime = events.filter((e) => e.status !== "cancelled").reduce((s, e) => s + e.estimated_revenue, 0);

  return (
    <>
      <Link to="/app/clients" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Clients</Link>
      <div className="mb-6 grid gap-4 sm:flex sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold">{c.full_name}</h1>
            {c.is_vip && <Pill tone="gold"><Crown className="mr-1 size-3" />VIP</Pill>}
            {events.length > 1 && <Pill tone="success">Repeat client</Pill>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{code("C", c.client_number)}{c.company_name ? ` · ${c.company_name}` : ""}{c.category ? ` · ${c.category}` : ""}</p>
        </div>
        <div className="flex gap-2">
          {can("events", "create") && <Button size="sm" variant="outline" onClick={() => quick("event")}><Plus className="size-4" /> Event</Button>}
          {can("clients", "edit") && <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" /> Edit</Button>}
          {can("clients", "delete") && <Button size="icon" variant="ghost" aria-label="Delete client" onClick={() => setDeleting(true)}><Trash2 className="size-4" /></Button>}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid content-start gap-4">
          <div className="grid grid-cols-3 gap-3">
            <Mini label="Total events" value={String(events.length)} />
            <Mini label="Upcoming" value={String(events.filter((e) => e.start_date >= today && e.status !== "cancelled").length)} />
            <Mini label="Lifetime value (est.)" value={formatMoney(lifetime, currency)} />
          </div>
          <Card title="Events">
            {events.length === 0 ? <p className="text-sm text-muted-foreground">No events yet.</p> : (
              <ul className="-my-2 divide-y">
                {events.map((e) => (
                  <li key={e.id}><Link to="/app/events/$eventId" params={{ eventId: e.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 hover:opacity-80">
                    <span className="min-w-0"><span className="block truncate text-sm font-medium">{e.name}</span><span className="text-xs text-muted-foreground">{formatDate(e.start_date)} · {formatMoney(e.estimated_revenue, currency)}</span></span>
                    <Pill tone={eventTone(e.status)}>{labelOf(EVENT_STATUSES, e.status)}</Pill>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Originating leads">
            {c.leads.length === 0 ? <p className="text-sm text-muted-foreground">No linked leads.</p> : (
              <ul className="-my-2 divide-y">
                {c.leads.map((l) => (
                  <li key={l.id}><Link to="/app/leads/$leadId" params={{ leadId: l.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                    <span className="truncate text-sm">{code("L", l.lead_number)} · {l.event_title ?? l.contact_name}</span>
                    <Pill tone={stageTone(l.stage)}>{labelOf(LEAD_STAGES, l.stage)}</Pill>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
          <p className="text-xs text-muted-foreground">Quotations, contracts, invoices and payments will appear on this profile as those modules go live.</p>
        </div>
        <div className="grid content-start gap-4">
          <Card title="Contact">
            <ul className="grid gap-3 text-sm">
              {c.phone && <li className="flex items-center gap-2.5"><Phone className="size-4 text-muted-foreground" /><a href={`tel:${c.phone}`} className="hover:underline">{c.phone}</a></li>}
              {(c.whatsapp ?? c.phone) && <li className="flex items-center gap-2.5"><MessageCircle className="size-4 text-muted-foreground" /><a href={`https://wa.me/${(c.whatsapp ?? c.phone ?? "").replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="hover:underline">WhatsApp</a></li>}
              {c.email && <li className="flex min-w-0 items-center gap-2.5"><Mail className="size-4 shrink-0 text-muted-foreground" /><a href={`mailto:${c.email}`} className="truncate hover:underline">{c.email}</a></li>}
              {!c.phone && !c.email && <li className="text-muted-foreground">No contact details.</li>}
            </ul>
          </Card>
          <Card title="Billing & tax">
            <dl className="grid gap-3 text-sm">
              <div><dt className="text-xs text-muted-foreground">Billing address</dt><dd className="whitespace-pre-wrap">{c.billing_address ?? "—"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">GSTIN</dt><dd className="font-mono text-xs">{c.gstin ?? "—"}</dd></div>
              {c.pan && <div><dt className="text-xs text-muted-foreground">PAN</dt><dd className="font-mono text-xs">{c.pan}</dd></div>}
            </dl>
          </Card>
          {(c.tags.length > 0 || c.notes) && (
            <Card title="Notes">
              {c.tags.length > 0 && <div className="mb-3 flex flex-wrap gap-1.5">{c.tags.map((t) => <Pill key={t}>{t}</Pill>)}</div>}
              {c.notes && <p className="whitespace-pre-wrap text-sm">{c.notes}</p>}
            </Card>
          )}
        </div>
      </div>
      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader className="px-6 pt-6"><SheetTitle>Edit client</SheetTitle></SheetHeader>
          <div className="px-6 pb-8"><ClientForm client={c} onDone={() => setEditing(false)} /></div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete this client?</AlertDialogTitle><AlertDialogDescription>Their events stay but will no longer be linked to a client.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => del.mutate()}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-xl border bg-card p-4"><p className="truncate text-xs text-muted-foreground">{label}</p><p className="mt-1 truncate font-display text-lg font-semibold">{value}</p></div>;
}
