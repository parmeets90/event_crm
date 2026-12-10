import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, EmptyState, ErrorNote, Pill } from "@/components/app/ui";
import { useOrg } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { useToday } from "@/lib/use-today";
import { linkState, portalPath } from "@/lib/portal";

const TONE = { active: "success", expired: "warning", revoked: "danger" } as const;

async function copy(token: string) {
    try { await navigator.clipboard.writeText(`${window.location.origin}${portalPath(token)}`); toast.success("Link copied"); } catch { toast.error("Couldn't copy — open the link and copy it from the address bar"); }
}

export function PortalLinks({ eventId }: { eventId: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const [target, setTarget] = useState("client");
  const [expires, setExpires] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);
  const key = ["portal_links", orgId, eventId];
  const links = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("portal_links").select("*, booking:vendor_bookings(service, vendor:vendors(name))").eq("organization_id", orgId).eq("event_id", eventId).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const bookings = useQuery({
    queryKey: ["vendor_bookings", orgId, "portal", eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("vendor_bookings").select("id, service, vendor:vendors(name)").eq("organization_id", orgId).eq("event_id", eventId).neq("status", "cancelled");
      if (error) throw error;
      return data ?? [];
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      const vendor = target !== "client";
      const { error } = await supabase.from("portal_links").insert({ organization_id: orgId, event_id: eventId, kind: vendor ? "vendor" : "client", vendor_booking_id: vendor ? target : null, expires_at: expires || null });
      if (error) throw error;
    },
    onSuccess: async () => { setExpires(""); await qc.invalidateQueries({ queryKey: key }); toast.success("Share link created"); },
    onError: (e) => toast.error(e.message),
  });
  const revoke = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("portal_links").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("organization_id", orgId); if (error) throw error; },
    onSuccess: async () => { setRevoking(null); await qc.invalidateQueries({ queryKey: key }); toast.success("Link turned off"); },
    onError: (e) => toast.error(e.message),
  });
  const editable = can("events", "edit");
  return <section className="grid gap-4">
    <p className="text-sm text-muted-foreground">Read-only pages you can share with the client or a vendor. Nothing is sent from here — copy the link and share it yourself. Internal costs are never shown.</p>
    {editable && <Card title="New share link"><div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
      <label className="grid gap-1 text-sm">For<select aria-label="Share with" className="h-9 rounded-md border bg-background px-2" value={target} onChange={(e) => setTarget(e.target.value)}><option value="client">Client — schedule, quotes, invoices, payments</option>{(bookings.data ?? []).map((b) => <option key={b.id} value={b.id}>Vendor — {b.vendor?.name ?? "Vendor"} ({b.service})</option>)}</select></label>
      <label className="grid gap-1 text-sm">Expires (optional)<Input type="date" aria-label="Expires on" value={expires} min={today} onChange={(e) => setExpires(e.target.value)} /></label>
      <Button disabled={create.isPending} onClick={() => create.mutate()}><Plus className="size-4" /> Create link</Button>
    </div></Card>}
    {links.isError ? <ErrorNote error={links.error} /> : links.isPending ? <Skeleton className="h-32" /> : links.data.length === 0 ? <EmptyState icon={Link2} title="No share links" body="Create a link to give a client or vendor a read-only view." /> : <ul className="divide-y rounded-lg border">{links.data.map((l) => {
      const s = linkState(l, today);
      return <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
        <div className="min-w-0"><p className="font-medium">{l.kind === "client" ? "Client portal" : `Vendor — ${l.booking?.vendor?.name ?? "Vendor"} (${l.booking?.service ?? ""})`} <Pill tone={TONE[s]} className="ml-1 capitalize">{s}</Pill></p><p className="text-xs text-muted-foreground">Created {formatDate(l.created_at)}{l.expires_at ? ` · expires ${formatDate(l.expires_at)}` : ""} · {l.last_viewed_at ? `last opened ${formatDate(l.last_viewed_at)}` : "not opened yet"}</p></div>
        {s === "active" && <div className="flex gap-1"><Button size="sm" variant="outline" onClick={() => void copy(l.token)}><Copy className="size-4" /> Copy link</Button><Button size="sm" variant="ghost" asChild><a href={portalPath(l.token)} target="_blank" rel="noreferrer">Open</a></Button>{editable && <Button size="sm" variant="ghost" onClick={() => setRevoking(l.id)}>Turn off</Button>}</div>}
      </li>;
    })}</ul>}
    <AlertDialog open={revoking !== null} onOpenChange={(v) => !v && setRevoking(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Turn off this link?</AlertDialogTitle><AlertDialogDescription>Anyone using it will no longer see the page. This can't be undone; create a new link if needed.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={revoke.isPending} onClick={() => revoking && revoke.mutate(revoking)}>Turn off</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
