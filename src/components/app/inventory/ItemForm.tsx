import type { FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import { INVENTORY_CATEGORIES, type InventoryItem } from "@/lib/inventory";

export function useWarehouses() {
  const { orgId, can } = useOrg();
  return useQuery({
    queryKey: ["warehouses", orgId],
    queryFn: async () => { const { data, error } = await supabase.from("warehouses").select("*").eq("organization_id", orgId).order("name"); if (error) throw error; return data ?? []; },
    enabled: can("inventory", "view"),
  });
}

export function ItemForm({ item, onDone }: { item: InventoryItem | null; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const warehouses = useWarehouses();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      if (!name) throw new Error("Enter the item name.");
      const quantity = Math.trunc(num(fd, "quantity") ?? 0);
      if (quantity < 0) throw new Error("Quantity can't be negative.");
      const values = { name, category: fdText(fd, "category"), sku: str(fd, "sku"), unit: str(fd, "unit") ?? "pcs", quantity, warehouse_id: str(fd, "warehouse_id"), notes: str(fd, "notes"), is_active: fdText(fd, "active") !== "inactive" };
      const result = item
        ? await supabase.from("inventory_items").update(values).eq("id", item.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("inventory_items").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["inventory", orgId] }); toast.success(item ? "Item updated" : "Item added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Item name" htmlFor="item-name"><Input id="item-name" name="name" required autoFocus defaultValue={item?.name ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Category"><NativeSelect aria-label="Item category" name="category" options={INVENTORY_CATEGORIES} defaultValue={item?.category ?? "other"} /></FormField><FormField label="Warehouse"><NativeSelect aria-label="Item warehouse" name="warehouse_id" placeholder="Not assigned" options={(warehouses.data ?? []).map((w) => ({ value: w.id, label: w.name }))} defaultValue={item?.warehouse_id ?? ""} /></FormField></div>
    <div className="grid grid-cols-3 gap-3"><FormField label="Quantity owned" htmlFor="item-qty"><Input id="item-qty" name="quantity" type="number" min="0" step="1" required defaultValue={item?.quantity ?? 0} /></FormField><FormField label="Unit" htmlFor="item-unit"><Input id="item-unit" name="unit" defaultValue={item?.unit ?? "pcs"} /></FormField><FormField label="SKU / code" htmlFor="item-sku"><Input id="item-sku" name="sku" defaultValue={item?.sku ?? ""} /></FormField></div>
    <FormField label="Status"><NativeSelect aria-label="Item status" name="active" options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} defaultValue={item?.is_active === false ? "inactive" : "active"} /></FormField>
    <FormField label="Notes" htmlFor="item-notes"><Textarea id="item-notes" name="notes" rows={2} defaultValue={item?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : item ? "Save item" : "Add item"}</Button></div>
  </form>;
}
