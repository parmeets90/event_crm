import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import { type Venue } from "@/lib/venues";

export function VenueForm({ venue, onDone }: { venue: Venue | null; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      if (!name) throw new Error("Enter the venue name.");
      const capacity = num(fd, "capacity");
      const values = { name, contact_person: str(fd, "contact_person"), phone: str(fd, "phone"), email: str(fd, "email"), city: str(fd, "city"), address: str(fd, "address"), capacity, notes: str(fd, "notes"), is_active: fdText(fd, "active") !== "inactive" };
      const result = venue
        ? await supabase.from("venues").update(values).eq("id", venue.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("venues").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["venues", orgId] }); toast.success(venue ? "Venue updated" : "Venue added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Venue name" htmlFor="venue-name"><Input id="venue-name" name="name" required autoFocus defaultValue={venue?.name ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Contact person" htmlFor="venue-contact"><Input id="venue-contact" name="contact_person" defaultValue={venue?.contact_person ?? ""} /></FormField><FormField label="Phone" htmlFor="venue-phone"><Input id="venue-phone" name="phone" type="tel" defaultValue={venue?.phone ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Email" htmlFor="venue-email"><Input id="venue-email" name="email" type="email" defaultValue={venue?.email ?? ""} /></FormField><FormField label="City" htmlFor="venue-city"><Input id="venue-city" name="city" defaultValue={venue?.city ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Guest capacity" htmlFor="venue-capacity"><Input id="venue-capacity" name="capacity" type="number" min="0" step="1" defaultValue={venue?.capacity ?? ""} /></FormField><FormField label="Status"><NativeSelect aria-label="Venue status" name="active" options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} defaultValue={venue?.is_active === false ? "inactive" : "active"} /></FormField></div>
    <FormField label="Address" htmlFor="venue-address"><Textarea id="venue-address" name="address" defaultValue={venue?.address ?? ""} /></FormField>
    <FormField label="Notes" htmlFor="venue-notes"><Textarea id="venue-notes" name="notes" rows={2} defaultValue={venue?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : venue ? "Save venue" : "Add venue"}</Button></div>
  </form>;
}
