import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { GST_RATES } from "@/lib/constants";
import { useOrg } from "@/lib/org";
import type { CatalogItem } from "@/lib/catalogue";

const UNITS = ["unit", "hour", "day", "event", "person", "plate", "room", "set"].map((value) => ({ value, label: value }));

export function ServiceForm({ service, onDone }: { service: CatalogItem | null; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const [active, setActive] = useState(service?.is_active ?? true);
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      if (name.length < 2) throw new Error("Enter a service name.");
      const values = {
        name,
        category: fdText(fd, "category").trim() || "Services",
        description: str(fd, "description"),
        unit: fdText(fd, "unit") || "unit",
        sac_code: str(fd, "sac_code"),
        unit_price: num(fd, "unit_price") ?? 0,
        unit_cost: num(fd, "unit_cost") ?? 0,
        gst_rate: Number(fdText(fd, "gst_rate")),
        is_active: active,
      };
      const result = service
        ? await supabase.from("catalog_items").update(values).eq("id", service.id)
        : await supabase.from("catalog_items").insert({ ...values, organization_id: orgId, created_by: userId });
      if (result.error) throw result.error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["catalogue", orgId] });
      toast.success(service ? "Service updated" : "Service added");
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <form className="grid gap-4" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Service name" className="sm:col-span-2"><Input name="name" defaultValue={service?.name ?? ""} placeholder="e.g. Floral stage décor" autoFocus /></FormField>
        <FormField label="Category"><Input name="category" defaultValue={service?.category ?? "Services"} list="service-categories" /><datalist id="service-categories"><option value="Décor" /><option value="Catering" /><option value="Sound & lighting" /><option value="Photography" /><option value="Entertainment" /><option value="Planning" /></datalist></FormField>
        <FormField label="Charged per"><NativeSelect name="unit" defaultValue={service?.unit ?? "unit"} options={UNITS} /></FormField>
        <FormField label="Selling price / unit"><Input name="unit_price" type="number" min={0} step="0.01" defaultValue={service?.unit_price ?? 0} /></FormField>
        <FormField label="Internal cost / unit" hint="Never shown on the client document."><Input name="unit_cost" type="number" min={0} step="0.01" defaultValue={service?.unit_cost ?? 0} /></FormField>
        <FormField label="SAC / HSN"><Input name="sac_code" defaultValue={service?.sac_code ?? "998596"} /></FormField>
        <FormField label="GST rate"><NativeSelect name="gst_rate" defaultValue={String(service?.gst_rate ?? 18)} options={GST_RATES} /></FormField>
        <FormField label="Description" className="sm:col-span-2"><Textarea name="description" rows={2} defaultValue={service?.description ?? ""} placeholder="What the client receives" /></FormField>
      </div>
      <label className="flex items-center justify-between rounded-lg border px-4 py-3 text-sm"><span>Available for new quotations</span><Switch checked={active} onCheckedChange={setActive} aria-label="Service active" /></label>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : service ? "Save service" : "Add service"}</Button></div>
    </form>
  );
}
