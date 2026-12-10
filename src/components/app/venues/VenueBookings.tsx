import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Handshake, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, Pill, type Tone } from "@/components/app/ui";
import { VenueBookingForm } from "@/components/app/venues/VenueBookingForm";
import { useOrg } from "@/lib/org";
import { formatDate, formatMoney } from "@/lib/format";
import { bookingStatusLabel, bookingTotals, overlapsBooking, type VenueBooking } from "@/lib/venues";

const TONE: Record<string, Tone> = { requested: "warning", confirmed: "success", completed: "neutral", cancelled: "danger" };

export function VenueBookings({ eventId }: { eventId?: string }) {
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<VenueBooking | null>(null);
  const [deleting, setDeleting] = useState<VenueBooking | null>(null);
  const allowed = can("events", "view");
  const bookings = useQuery({
    queryKey: ["venue_bookings", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("venue_bookings").select("*, venue:venues(name), event:events(name)").eq("organization_id", orgId).order("start_date", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("venue_bookings").delete().eq("id", id).eq("organization_id", orgId).select("id").single(); if (error) throw error; },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["venue_bookings", orgId] }); toast.success("Booking removed"); },
    onError: (error) => toast.error(error.message),
  });
  if (!allowed) return <p className="text-sm text-muted-foreground">Your role does not have access to venues.</p>;
  const all = bookings.data ?? [];
  const live = all.filter((b) => b.status !== "cancelled");
  const rows = eventId ? all.filter((b) => b.event_id === eventId) : all;
  const clash = (b: VenueBooking) => b.status !== "cancelled" && live.some((o) => o.id !== b.id && o.venue_id === b.venue_id && overlapsBooking(o, b));
  const totals = bookingTotals(rows);
  return <section className="grid gap-4">
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm"><p><span className="text-muted-foreground">Committed </span><span className="font-semibold">{formatMoney(totals.committed, currency)}</span></p><p><span className="text-muted-foreground">Awaiting confirmation </span><span className="font-semibold">{formatMoney(totals.pending, currency)}</span></p></div>
      {can("events", "edit") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Book venue</Button>}
    </div>
    {bookings.isError ? <ErrorNote error={bookings.error} /> : bookings.isPending ? <Skeleton className="h-40" /> : rows.length === 0 ? <EmptyState icon={Handshake} title="No venue bookings" body="Venues booked for events will appear here." /> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Venue / space</th>{!eventId && <th className="font-medium">Event</th>}<th className="font-medium">Dates</th><th className="font-medium">Status</th><th className="text-right font-medium">Amount</th><th /></tr></thead><tbody className="divide-y">{rows.map((b) => <tr key={b.id}>
      <td className="py-4"><p className="font-medium">{b.venue?.name ?? "Venue"}</p><p className="text-xs text-muted-foreground">{b.space}</p>{clash(b) && <p className="mt-1 flex items-center gap-1 text-xs text-warning"><TriangleAlert className="size-3" /> Overlaps another booking of this venue</p>}</td>
      {!eventId && <td><Link className="hover:underline" to="/app/events/$eventId" params={{ eventId: b.event_id }}>{b.event?.name ?? "Event"}</Link></td>}
      <td>{b.start_date ? `${formatDate(b.start_date)}${b.end_date && b.end_date !== b.start_date ? ` – ${formatDate(b.end_date)}` : ""}` : "—"}</td>
      <td><Pill tone={TONE[b.status] ?? "neutral"}>{bookingStatusLabel(b.status)}</Pill></td>
      <td className="text-right font-medium">{formatMoney(b.amount, currency)}</td>
      <td><div className="flex justify-end">{can("events", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit booking ${b.space}`} onClick={() => { setEditing(b); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("events", "edit") && <Button size="icon" variant="ghost" aria-label={`Delete booking ${b.space}`} onClick={() => setDeleting(b)}><Trash2 className="size-4" /></Button>}</div></td>
    </tr>)}</tbody></table></div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit booking" : "Book venue"}</DialogTitle><DialogDescription>Record what was agreed with the venue. Nothing is sent to them from here.</DialogDescription></DialogHeader>{open && <VenueBookingForm booking={editing} {...(eventId ? { fixedEventId: eventId } : {})} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this booking?</AlertDialogTitle><AlertDialogDescription>“{deleting?.space}” will be permanently removed.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
