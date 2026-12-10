import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, Pill, type Tone } from "@/components/app/ui";
import { ReservationForm } from "@/components/app/inventory/ReservationForm";
import { useOrg } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { RESERVATION_STATUSES, type Reservation } from "@/lib/inventory";

const TONE: Record<string, Tone> = { reserved: "warning", dispatched: "gold", returned: "success", cancelled: "neutral" };

export function Reservations({ eventId, eventStart, eventEnd }: { eventId?: string; eventStart?: string; eventEnd?: string }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [deleting, setDeleting] = useState<Reservation | null>(null);
  const allowed = can("inventory", "view");
  const list = useQuery({
    queryKey: ["inventory", orgId, "reservations", eventId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("inventory_reservations").select("*, item:inventory_items(name, unit), event:events(name)").eq("organization_id", orgId).order("start_date");
      if (eventId) q = q.eq("event_id", eventId);
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("inventory_reservations").delete().eq("id", id).eq("organization_id", orgId).select("id").single(); if (error) throw error; },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["inventory", orgId] }); toast.success("Reservation removed"); },
    onError: (error) => toast.error(error.message),
  });
  if (!allowed) return <p className="text-sm text-muted-foreground">Your role does not have access to inventory.</p>;
  const rows = list.data ?? [];
  return <section className="grid gap-4">
    {can("inventory", "create") && <div className="flex justify-end"><Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Reserve items</Button></div>}
    {list.isError ? <ErrorNote error={list.error} /> : list.isPending ? <Skeleton className="h-40" /> : rows.length === 0 ? <EmptyState icon={CalendarClock} title="No reservations" body="Reserve inventory for event dates to avoid double-booking stock." /> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Item</th>{!eventId && <th className="font-medium">Event</th>}<th className="font-medium">Dates</th><th className="text-right font-medium">Qty</th><th className="pl-4 font-medium">Status</th><th /></tr></thead><tbody className="divide-y">{rows.map((r) => <tr key={r.id}>
      <td className="py-4"><p className="font-medium">{r.item?.name ?? "Item"}</p>{r.notes && <p className="text-xs text-muted-foreground">{r.notes}</p>}</td>
      {!eventId && <td><Link className="hover:underline" to="/app/events/$eventId" params={{ eventId: r.event_id }}>{r.event?.name ?? "Event"}</Link></td>}
      <td>{formatDate(r.start_date)}{r.end_date !== r.start_date ? ` – ${formatDate(r.end_date)}` : ""}</td>
      <td className="text-right font-medium">{r.quantity} {r.item?.unit ?? ""}</td>
      <td className="pl-4"><Pill tone={TONE[r.status] ?? "neutral"}>{RESERVATION_STATUSES.find((s) => s.value === r.status)?.label ?? r.status}</Pill></td>
      <td><div className="flex justify-end">{can("inventory", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit reservation ${r.item?.name ?? ""}`} onClick={() => { setEditing(r); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("inventory", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete reservation ${r.item?.name ?? ""}`} onClick={() => setDeleting(r)}><Trash2 className="size-4" /></Button>}</div></td>
    </tr>)}</tbody></table></div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit reservation" : "Reserve items"}</DialogTitle><DialogDescription>Stock is held for every day from “out from” to “back by”.</DialogDescription></DialogHeader>{open && <ReservationForm reservation={editing} {...(eventId ? { fixedEventId: eventId } : {})} {...(eventStart ? { defaultStart: eventStart } : {})} {...(eventEnd ? { defaultEnd: eventEnd } : {})} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this reservation?</AlertDialogTitle><AlertDialogDescription>The items will become available again for these dates.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
