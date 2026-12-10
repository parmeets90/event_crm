import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { ItemForm, useWarehouses } from "@/components/app/inventory/ItemForm";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { INVENTORY_CATEGORIES, availableFor, type InventoryItem } from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/app/inventory")({
  head: () => ({ meta: [
    { title: "Inventory · EventFlow" },
    { name: "description", content: "Stock you own, where it is kept and how much is free on any date." },
    { property: "og:title", content: "Inventory · EventFlow" },
    { property: "og:description", content: "Track event inventory and date-based availability." },
  ] }),
  component: InventoryPage,
});

function InventoryPage() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const warehouses = useWarehouses();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [deleting, setDeleting] = useState<InventoryItem | null>(null);
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("");
  const [date, setDate] = useState("");
  const on = date || today;
  const allowed = can("inventory", "view");
  const data = useQuery({
    queryKey: ["inventory", orgId, "items"],
    queryFn: async () => {
      const [i, r] = await Promise.all([
        supabase.from("inventory_items").select("*").eq("organization_id", orgId).order("name"),
        supabase.from("inventory_reservations").select("id, item_id, quantity, start_date, end_date, status").eq("organization_id", orgId),
      ]);
      if (i.error) throw i.error;
      if (r.error) throw r.error;
      return { items: i.data ?? [], reservations: r.data ?? [] };
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("inventory_items").delete().eq("id", id).eq("organization_id", orgId).select("id").single();
      if (error) throw new Error(error.code === "23503" ? "This item has reservations. Mark it inactive instead." : error.message);
    },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["inventory", orgId] }); toast.success("Item removed"); },
    onError: (error) => { setDeleting(null); toast.error(error.message); },
  });
  const items = data.data?.items ?? [];
  const whName = (id: string | null) => warehouses.data?.find((w) => w.id === id)?.name ?? "—";
  const rows = items.filter((i) => (warehouse === "" || i.warehouse_id === warehouse) && `${i.name} ${i.sku ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeader title="Inventory" subtitle="What you own and how much is free on a given date." />
    {!allowed ? <p className="text-sm text-muted-foreground">Your role does not have access to inventory.</p> : <section className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Input className="w-full sm:max-w-xs" aria-label="Search inventory" placeholder="Search name or code" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="w-44"><NativeSelect aria-label="Filter warehouse" value={warehouse} placeholder="All warehouses" options={(warehouses.data ?? []).map((w) => ({ value: w.id, label: w.name }))} onChange={(e) => setWarehouse(e.target.value)} /></div>
        <Input className="w-40" type="date" aria-label="Availability date" value={on} onChange={(e) => setDate(e.target.value)} />
        {can("inventory", "create") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Add item</Button>}
      </div>
      {data.isError ? <ErrorNote error={data.error} /> : data.isPending ? <Skeleton className="h-40" /> : items.length === 0 ? <EmptyState icon={Package} title="No inventory yet" body="Add chairs, props, lights and other stock you rent out to events." /> : rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No matching items.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Item</th><th className="font-medium">Category</th><th className="font-medium">Warehouse</th><th className="text-right font-medium">Owned</th><th className="text-right font-medium">Free on date</th><th /></tr></thead><tbody className="divide-y">{rows.map((i) => {
        const free = availableFor(i.quantity, (data.data?.reservations ?? []).filter((r) => r.item_id === i.id), on, on);
        return <tr key={i.id}>
          <td className="py-4"><p className="font-medium">{i.name}</p><p className="text-xs text-muted-foreground">{i.sku}</p>{!i.is_active && <Pill>Inactive</Pill>}</td>
          <td>{INVENTORY_CATEGORIES.find((c) => c.value === i.category)?.label ?? i.category}</td>
          <td>{whName(i.warehouse_id)}</td>
          <td className="text-right">{i.quantity} {i.unit}</td>
          <td className={`text-right font-medium ${free === 0 ? "text-destructive" : ""}`}>{free} {i.unit}</td>
          <td><div className="flex justify-end">{can("inventory", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit item ${i.name}`} onClick={() => { setEditing(i); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("inventory", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete item ${i.name}`} onClick={() => setDeleting(i)}><Trash2 className="size-4" /></Button>}</div></td>
        </tr>;
      })}</tbody></table></div>}
    </section>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit item" : "Add item"}</DialogTitle><DialogDescription>Quantity owned is the total stock across all events.</DialogDescription></DialogHeader>{open && <ItemForm item={editing} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>Items with reservations can't be removed; mark them inactive instead.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
