import { useState, type FormEvent } from "react";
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
import { MOVEMENT_KINDS, MOVEMENT_REASONS, stockAfter, type InventoryItem, type Warehouse } from "@/lib/inventory";

export function MovementForm({ items, warehouses, today, onDone }: { items: InventoryItem[]; warehouses: Warehouse[]; today: string; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [kind, setKind] = useState("in");
  const [itemId, setItemId] = useState("");
  const item = items.find((i) => i.id === itemId);
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      if (!item) throw new Error("Choose an item.");
      const quantity = kind === "transfer" ? item.quantity : Math.trunc(num(fd, "quantity") ?? 0);
      if (quantity <= 0) throw new Error(kind === "transfer" ? "This item has no stock to move." : "Enter a quantity above zero.");
      if (stockAfter(item.quantity, kind, quantity) === null) throw new Error(`Only ${item.quantity} ${item.unit} in stock.`);
      const to = str(fd, "to_warehouse_id");
      if (kind === "transfer" && !to) throw new Error("Choose the destination warehouse.");
      const { error } = await supabase.from("stock_movements").insert({
        organization_id: orgId, item_id: item.id, kind, quantity, to_warehouse_id: kind === "transfer" ? to : null,
        reason: str(fd, "reason"), movement_date: fdText(fd, "movement_date") || today, notes: str(fd, "notes"),
      }).select("id").single();
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["inventory", orgId] }), qc.invalidateQueries({ queryKey: ["stock-movements", orgId] })]);
      toast.success("Movement recorded"); onDone();
    },
    onError: (error) => toast.error(error.message),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); };
  return <form className="grid gap-4" onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label="Type" htmlFor="mv-kind"><NativeSelect id="mv-kind" name="kind" value={kind} options={MOVEMENT_KINDS} onChange={(e) => setKind(e.target.value)} /></FormField>
      <FormField label="Item" htmlFor="mv-item"><NativeSelect id="mv-item" name="item_id" value={itemId} placeholder="Choose item" options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.quantity} ${i.unit})` }))} onChange={(e) => setItemId(e.target.value)} /></FormField>
      {kind === "transfer"
        ? <FormField label="Move to" htmlFor="mv-to" className="sm:col-span-2" hint="The whole item moves; its reservations stay as they are."><NativeSelect id="mv-to" name="to_warehouse_id" placeholder="Choose warehouse" options={warehouses.filter((w) => w.id !== item?.warehouse_id).map((w) => ({ value: w.id, label: w.name }))} /></FormField>
        : <>
          <FormField label="Quantity" htmlFor="mv-qty"><Input id="mv-qty" name="quantity" type="number" min={1} step={1} required /></FormField>
          <FormField label="Reason" htmlFor="mv-reason"><NativeSelect key={kind} id="mv-reason" name="reason" placeholder="Choose reason" options={MOVEMENT_REASONS[kind] ?? []} /></FormField>
        </>}
      <FormField label="Date" htmlFor="mv-date"><Input id="mv-date" name="movement_date" type="date" defaultValue={today} /></FormField>
    </div>
    <FormField label="Notes" htmlFor="mv-notes"><Textarea id="mv-notes" name="notes" rows={2} /></FormField>
    <p className="text-xs text-muted-foreground">Movements can't be edited or deleted later. To correct one, record the opposite movement.</p>
    <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Record movement"}</Button>
  </form>;
}
