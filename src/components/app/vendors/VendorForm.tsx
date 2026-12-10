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
import { VENDOR_CATEGORIES, type Vendor } from "@/lib/vendors";

export function VendorForm({ vendor, onDone }: { vendor: Vendor | null; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      if (!name) throw new Error("Enter the vendor name.");
      const rating = num(fd, "rating");
      const values = { name, category: fdText(fd, "category"), contact_person: str(fd, "contact_person"), phone: str(fd, "phone"), email: str(fd, "email"), city: str(fd, "city"), gstin: str(fd, "gstin"), rating: rating && rating >= 1 && rating <= 5 ? rating : null, notes: str(fd, "notes"), is_active: fdText(fd, "active") !== "inactive" };
      const result = vendor
        ? await supabase.from("vendors").update(values).eq("id", vendor.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("vendors").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["vendors", orgId] }); toast.success(vendor ? "Vendor updated" : "Vendor added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Vendor name" htmlFor="vendor-name"><Input id="vendor-name" name="name" required autoFocus defaultValue={vendor?.name ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Category"><NativeSelect aria-label="Vendor category" name="category" options={VENDOR_CATEGORIES} defaultValue={vendor?.category ?? "other"} /></FormField><FormField label="Status"><NativeSelect aria-label="Vendor status" name="active" options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} defaultValue={vendor?.is_active === false ? "inactive" : "active"} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Contact person" htmlFor="vendor-contact"><Input id="vendor-contact" name="contact_person" defaultValue={vendor?.contact_person ?? ""} /></FormField><FormField label="Phone" htmlFor="vendor-phone"><Input id="vendor-phone" name="phone" type="tel" defaultValue={vendor?.phone ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Email" htmlFor="vendor-email"><Input id="vendor-email" name="email" type="email" defaultValue={vendor?.email ?? ""} /></FormField><FormField label="City" htmlFor="vendor-city"><Input id="vendor-city" name="city" defaultValue={vendor?.city ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="GSTIN" htmlFor="vendor-gstin"><Input id="vendor-gstin" name="gstin" defaultValue={vendor?.gstin ?? ""} /></FormField><FormField label="Your rating (1–5)" htmlFor="vendor-rating"><Input id="vendor-rating" name="rating" type="number" min="1" max="5" step="1" defaultValue={vendor?.rating ?? ""} /></FormField></div>
    <FormField label="Notes" htmlFor="vendor-notes"><Textarea id="vendor-notes" name="notes" rows={2} defaultValue={vendor?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : vendor ? "Save vendor" : "Add vendor"}</Button></div>
  </form>;
}
