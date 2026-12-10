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
import { RSVP_STATUSES, parseGuestLines, type Guest } from "@/lib/guests";

export function GuestForm({ guest, eventId, onDone }: { guest: Guest | null; eventId: string; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const full_name = fdText(fd, "full_name").trim();
      if (!full_name) throw new Error("Enter the guest's name.");
      const size = num(fd, "party_size") ?? 1;
      if (size < 1 || size > 50) throw new Error("Party size must be between 1 and 50.");
      const values = { full_name, phone: str(fd, "phone"), email: str(fd, "email"), guest_group: str(fd, "guest_group"), party_size: size, rsvp: fdText(fd, "rsvp"), dietary: str(fd, "dietary"), accommodation: str(fd, "accommodation"), notes: str(fd, "notes") };
      const result = guest
        ? await supabase.from("event_guests").update(values).eq("id", guest.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("event_guests").insert({ ...values, organization_id: orgId, event_id: eventId }).select("id").single();
      if (result.error) throw result.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["event_guests", orgId] }); toast.success(guest ? "Guest updated" : "Guest added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Guest name" htmlFor="guest-name"><Input id="guest-name" name="full_name" required defaultValue={guest?.full_name ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Phone" htmlFor="guest-phone"><Input id="guest-phone" name="phone" type="tel" defaultValue={guest?.phone ?? ""} /></FormField><FormField label="Email" htmlFor="guest-email"><Input id="guest-email" name="email" type="email" defaultValue={guest?.email ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Group / side" htmlFor="guest-group"><Input id="guest-group" name="guest_group" placeholder="e.g. Groom's family" defaultValue={guest?.guest_group ?? ""} /></FormField><FormField label="Party size" htmlFor="guest-size" hint="Including plus-ones"><Input id="guest-size" name="party_size" type="number" min="1" max="50" defaultValue={guest?.party_size ?? 1} /></FormField></div>
    <FormField label="RSVP"><NativeSelect aria-label="Guest RSVP" name="rsvp" options={RSVP_STATUSES} defaultValue={guest?.rsvp ?? "invited"} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Dietary needs" htmlFor="guest-diet"><Input id="guest-diet" name="dietary" placeholder="e.g. Jain, no onion" defaultValue={guest?.dietary ?? ""} /></FormField><FormField label="Stay / room" htmlFor="guest-stay"><Input id="guest-stay" name="accommodation" defaultValue={guest?.accommodation ?? ""} /></FormField></div>
    <FormField label="Notes" htmlFor="guest-notes"><Textarea id="guest-notes" name="notes" rows={2} defaultValue={guest?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : guest ? "Save guest" : "Add guest"}</Button></div>
  </form>;
}

export function BulkGuestForm({ eventId, onDone }: { eventId: string; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const rows = parseGuestLines(fdText(fd, "lines"));
      if (rows.length === 0) throw new Error("Paste at least one guest name.");
      const { error } = await supabase.from("event_guests").insert(rows.map((r) => ({ ...r, organization_id: orgId, event_id: eventId })));
      if (error) throw error;
      return rows.length;
    },
    onSuccess: async (n) => { await qc.invalidateQueries({ queryKey: ["event_guests", orgId] }); toast.success(`${n} guest${n === 1 ? "" : "s"} added`); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Guests, one per line" htmlFor="guest-lines" hint="Name, phone, group, party size — only the name is required"><Textarea id="guest-lines" name="lines" rows={8} placeholder={"Asha Rao, 98100 00000, Bride's family, 3\nVikram Singh"} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Adding…" : "Add guests"}</Button></div>
  </form>;
}
