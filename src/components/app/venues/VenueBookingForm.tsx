import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { logActivity, useOrg } from "@/lib/org";
import { BOOKING_STATUSES, exceedsCapacity, type VenueBooking } from "@/lib/venues";

export function VenueBookingForm({ booking, fixedEventId, onDone }: { booking: VenueBooking | null; fixedEventId?: string; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const [eventId, setEventId] = useState(booking?.event_id ?? fixedEventId ?? "");
  const [venueId, setVenueId] = useState(booking?.venue_id ?? "");
  const options = useQuery({
    queryKey: ["venues", orgId, "booking-options"],
    queryFn: async () => {
      const [v, e] = await Promise.all([
        supabase.from("venues").select("id, name, is_active, capacity").eq("organization_id", orgId).order("name"),
        supabase.from("events").select("id, name, start_date, end_date, guest_count").eq("organization_id", orgId).order("start_date", { ascending: false }),
      ]);
      if (v.error) throw v.error;
      if (e.error) throw e.error;
      return { venues: v.data ?? [], events: e.data ?? [] };
    },
  });
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const space = fdText(fd, "space").trim();
      if (!venueId) throw new Error("Choose a venue.");
      if (!eventId) throw new Error("Choose an event.");
      if (!space) throw new Error("Enter the space or hall booked.");
      const start_date = fdText(fd, "start_date"), end_date = fdText(fd, "end_date");
      if (!start_date || !end_date) throw new Error("Enter both booking dates.");
      if (start_date && end_date && end_date < start_date) throw new Error("End date must be on or after the start date.");
      const values = { venue_id: venueId, event_id: eventId, space, start_date, end_date, amount: num(fd, "amount") ?? 0, status: fdText(fd, "status"), notes: str(fd, "notes") };
      const result = booking
        ? await supabase.from("venue_bookings").update(values).eq("id", booking.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("venue_bookings").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, booking ? "venue_booking_updated" : "venue_booked", `${booking ? "Updated" : "Added"} venue booking: ${space}`);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["venue_bookings", orgId] }); await qc.invalidateQueries({ queryKey: ["activity", orgId] }); toast.success(booking ? "Booking updated" : "Booking added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  const venues = (options.data?.venues ?? []).filter((v) => v.is_active || v.id === booking?.venue_id);
  const selectedVenue = options.data?.venues.find((v) => v.id === venueId);
  const selectedEvent = options.data?.events.find((e) => e.id === eventId);
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Venue"><NativeSelect aria-label="Booking venue" value={venueId} placeholder={venues.length ? "Choose a venue" : "Add a venue first"} options={venues.map((v) => ({ value: v.id, label: v.name }))} onChange={(e) => setVenueId(e.target.value)} /></FormField>
    {!fixedEventId && <FormField label="Event"><NativeSelect aria-label="Booking event" value={eventId} placeholder="Choose an event" options={(options.data?.events ?? []).map((e) => ({ value: e.id, label: e.name }))} onChange={(e) => setEventId(e.target.value)} /></FormField>}
    {exceedsCapacity(selectedVenue?.capacity ?? null, selectedEvent?.guest_count ?? null) && <p className="text-sm text-warning">Event guest count exceeds this venue’s capacity ({selectedVenue?.capacity}).</p>}
    <FormField label="Space / hall" htmlFor="booking-space"><Input id="booking-space" name="space" required defaultValue={booking?.space ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="From" htmlFor="booking-start"><Input id="booking-start" name="start_date" type="date" required key={`start-${eventId}`} defaultValue={booking?.start_date ?? options.data?.events.find((e) => e.id === eventId)?.start_date ?? ""} /></FormField><FormField label="To" htmlFor="booking-end"><Input id="booking-end" name="end_date" type="date" required key={`end-${eventId}`} defaultValue={booking?.end_date ?? options.data?.events.find((e) => e.id === eventId)?.end_date ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Agreed amount" htmlFor="booking-amount"><Input id="booking-amount" name="amount" type="number" min="0" step="0.01" defaultValue={booking?.amount ?? ""} /></FormField><FormField label="Status"><NativeSelect aria-label="Booking status" name="status" options={BOOKING_STATUSES} defaultValue={booking?.status ?? "requested"} /></FormField></div>
    <FormField label="Notes" htmlFor="booking-notes"><Textarea id="booking-notes" name="notes" rows={2} defaultValue={booking?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : booking ? "Save booking" : "Add booking"}</Button></div>
  </form>;
}
