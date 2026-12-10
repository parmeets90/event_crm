import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { logActivity, useOrg } from "@/lib/org";
import { RESERVATION_STATUSES, availableFor, type Reservation } from "@/lib/inventory";

export function ReservationForm({ reservation, fixedEventId, defaultStart, defaultEnd, onDone }: { reservation: Reservation | null; fixedEventId?: string; defaultStart?: string; defaultEnd?: string; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const [eventId, setEventId] = useState(reservation?.event_id ?? fixedEventId ?? "");
  const [itemId, setItemId] = useState(reservation?.item_id ?? "");
  const [start, setStart] = useState(reservation?.start_date ?? defaultStart ?? "");
  const [end, setEnd] = useState(reservation?.end_date ?? defaultEnd ?? "");
  const [qty, setQty] = useState(String(reservation?.quantity ?? 1));
  const opts = useQuery({
    queryKey: ["inventory", orgId, "reservation-options"],
    queryFn: async () => {
      const [i, e, r] = await Promise.all([
        supabase.from("inventory_items").select("id, name, quantity, unit, is_active").eq("organization_id", orgId).order("name"),
        supabase.from("events").select("id, name, start_date, end_date").eq("organization_id", orgId).order("start_date", { ascending: false }),
        supabase.from("inventory_reservations").select("id, item_id, quantity, start_date, end_date, status").eq("organization_id", orgId),
      ]);
      for (const x of [i, e, r]) if (x.error) throw x.error;
      return { items: i.data ?? [], events: e.data ?? [], reservations: r.data ?? [] };
    },
  });
  const item = opts.data?.items.find((i) => i.id === itemId);
  const free = item && start && end && end >= start ? availableFor(item.quantity, (opts.data?.reservations ?? []).filter((r) => r.item_id === itemId), start, end, reservation?.id) : null;
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const quantity = Math.trunc(Number(qty));
      if (!itemId) throw new Error("Choose an item.");
      if (!eventId) throw new Error("Choose an event.");
      if (!start || !end) throw new Error("Choose the reservation dates.");
      if (end < start) throw new Error("Return date must be on or after the start date.");
      if (!(quantity > 0)) throw new Error("Quantity must be at least 1.");
      const values = { item_id: itemId, event_id: eventId, quantity, start_date: start, end_date: end, status: fdText(fd, "status"), notes: str(fd, "notes") };
      const result = reservation
        ? await supabase.from("inventory_reservations").update(values).eq("id", reservation.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("inventory_reservations").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, reservation ? "inventory_reservation_updated" : "inventory_reserved", `${reservation ? "Updated" : "Reserved"} ${quantity} × ${item?.name ?? "item"}`);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["inventory", orgId] }); await qc.invalidateQueries({ queryKey: ["activity", orgId] }); toast.success(reservation ? "Reservation updated" : "Items reserved"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  const items = (opts.data?.items ?? []).filter((i) => i.is_active || i.id === reservation?.item_id);
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Item"><NativeSelect aria-label="Reservation item" value={itemId} placeholder={items.length ? "Choose an item" : "Add inventory first"} options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.quantity} ${i.unit})` }))} onChange={(e) => setItemId(e.target.value)} /></FormField>
    {!fixedEventId && <FormField label="Event"><NativeSelect aria-label="Reservation event" value={eventId} placeholder="Choose an event" options={(opts.data?.events ?? []).map((e) => ({ value: e.id, label: e.name }))} onChange={(e) => { setEventId(e.target.value); const ev = opts.data?.events.find((x) => x.id === e.target.value); if (ev && !start) { setStart(ev.start_date); setEnd(ev.end_date); } }} /></FormField>}
    <div className="grid grid-cols-2 gap-3"><FormField label="Out from" htmlFor="res-start"><Input id="res-start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} /></FormField><FormField label="Back by" htmlFor="res-end"><Input id="res-end" type="date" required value={end} onChange={(e) => setEnd(e.target.value)} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Quantity" htmlFor="res-qty" {...(free !== null ? { hint: `${free} available for these dates` } : {})}><Input id="res-qty" type="number" min="1" step="1" required value={qty} onChange={(e) => setQty(e.target.value)} /></FormField><FormField label="Status"><NativeSelect aria-label="Reservation status" name="status" options={RESERVATION_STATUSES} defaultValue={reservation?.status ?? "reserved"} /></FormField></div>
    <FormField label="Notes" htmlFor="res-notes"><Textarea id="res-notes" name="notes" rows={2} defaultValue={reservation?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : reservation ? "Save reservation" : "Reserve"}</Button></div>
  </form>;
}
