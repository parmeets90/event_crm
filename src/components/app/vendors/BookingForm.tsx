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
import { BOOKING_STATUSES, type VendorBooking } from "@/lib/vendors";

export function BookingForm({ booking, fixedEventId, onDone }: { booking: VendorBooking | null; fixedEventId?: string; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const [eventId, setEventId] = useState(booking?.event_id ?? fixedEventId ?? "");
  const [vendorId, setVendorId] = useState(booking?.vendor_id ?? "");
  const options = useQuery({
    queryKey: ["vendors", orgId, "booking-options"],
    queryFn: async () => {
      const [v, e] = await Promise.all([
        supabase.from("vendors").select("id, name, is_active").eq("organization_id", orgId).order("name"),
        supabase.from("events").select("id, name").eq("organization_id", orgId).order("start_date", { ascending: false }),
      ]);
      if (v.error) throw v.error;
      if (e.error) throw e.error;
      return { vendors: v.data ?? [], events: e.data ?? [] };
    },
  });
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const service = fdText(fd, "service").trim();
      if (!vendorId) throw new Error("Choose a vendor.");
      if (!eventId) throw new Error("Choose an event.");
      if (!service) throw new Error("Describe the service booked.");
      const start_date = str(fd, "start_date"), end_date = str(fd, "end_date");
      if (start_date && end_date && end_date < start_date) throw new Error("End date must be on or after the start date.");
      const values = { vendor_id: vendorId, event_id: eventId, service, start_date, end_date, amount: num(fd, "amount") ?? 0, status: fdText(fd, "status"), notes: str(fd, "notes") };
      const result = booking
        ? await supabase.from("vendor_bookings").update(values).eq("id", booking.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("vendor_bookings").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, booking ? "vendor_booking_updated" : "vendor_booked", `${booking ? "Updated" : "Added"} vendor booking: ${service}`);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["vendor_bookings", orgId] }); await qc.invalidateQueries({ queryKey: ["activity", orgId] }); toast.success(booking ? "Booking updated" : "Booking added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  const vendors = (options.data?.vendors ?? []).filter((v) => v.is_active || v.id === booking?.vendor_id);
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Vendor"><NativeSelect aria-label="Booking vendor" value={vendorId} placeholder={vendors.length ? "Choose a vendor" : "Add a vendor first"} options={vendors.map((v) => ({ value: v.id, label: v.name }))} onChange={(e) => setVendorId(e.target.value)} /></FormField>
    {!fixedEventId && <FormField label="Event"><NativeSelect aria-label="Booking event" value={eventId} placeholder="Choose an event" options={(options.data?.events ?? []).map((e) => ({ value: e.id, label: e.name }))} onChange={(e) => setEventId(e.target.value)} /></FormField>}
    <FormField label="Service booked" htmlFor="booking-service"><Input id="booking-service" name="service" required defaultValue={booking?.service ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="From" htmlFor="booking-start"><Input id="booking-start" name="start_date" type="date" defaultValue={booking?.start_date ?? ""} /></FormField><FormField label="To" htmlFor="booking-end"><Input id="booking-end" name="end_date" type="date" defaultValue={booking?.end_date ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Agreed amount" htmlFor="booking-amount"><Input id="booking-amount" name="amount" type="number" min="0" step="0.01" defaultValue={booking?.amount ?? ""} /></FormField><FormField label="Status"><NativeSelect aria-label="Booking status" name="status" options={BOOKING_STATUSES} defaultValue={booking?.status ?? "requested"} /></FormField></div>
    <FormField label="Notes" htmlFor="booking-notes"><Textarea id="booking-notes" name="notes" rows={2} defaultValue={booking?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : booking ? "Save booking" : "Add booking"}</Button></div>
  </form>;
}
