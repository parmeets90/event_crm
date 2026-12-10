import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Warehouse as WarehouseIcon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, PageHeader } from "@/components/app/ui";
import { FormField, str } from "@/components/app/forms/FormField";
import { useWarehouses } from "@/components/app/inventory/ItemForm";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import type { Warehouse } from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/app/warehouses")({
  head: () => ({ meta: [
    { title: "Warehouses · EventFlow" },
    { name: "description", content: "Where your event inventory is stored." },
    { property: "og:title", content: "Warehouses · EventFlow" },
    { property: "og:description", content: "Manage inventory storage locations." },
  ] }),
  component: WarehousesPage,
});

function WarehouseForm({ warehouse, onDone }: { warehouse: Warehouse | null; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      if (!name) throw new Error("Enter the warehouse name.");
      const values = { name, city: str(fd, "city"), address: str(fd, "address") };
      const res = warehouse ? await supabase.from("warehouses").update(values).eq("id", warehouse.id).eq("organization_id", orgId).select("id").single() : await supabase.from("warehouses").insert({ ...values, organization_id: orgId }).select("id").single();
      if (res.error) throw res.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["warehouses", orgId] }); toast.success(warehouse ? "Warehouse updated" : "Warehouse added"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Warehouse name" htmlFor="wh-name"><Input id="wh-name" name="name" required autoFocus defaultValue={warehouse?.name ?? ""} /></FormField>
    <FormField label="City" htmlFor="wh-city"><Input id="wh-city" name="city" defaultValue={warehouse?.city ?? ""} /></FormField>
    <FormField label="Address" htmlFor="wh-address"><Input id="wh-address" name="address" defaultValue={warehouse?.address ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{warehouse ? "Save warehouse" : "Add warehouse"}</Button></div>
  </form>;
}

function WarehousesPage() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const list = useWarehouses();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Warehouse | null>(null);
  const [deleting, setDeleting] = useState<Warehouse | null>(null);
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("warehouses").delete().eq("id", id).eq("organization_id", orgId).select("id").single(); if (error) throw new Error(error.code === "23503" ? "Move this warehouse's items elsewhere first." : error.message); },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["warehouses", orgId] }); toast.success("Warehouse removed"); },
    onError: (e) => { setDeleting(null); toast.error(e.message); },
  });
  const rows = list.data ?? [];
  return <>
    <PageHeader title="Warehouses" subtitle="Storage locations for your inventory." actions={can("inventory", "create") ? <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Add warehouse</Button> : undefined} />
    {!can("inventory", "view") ? <p className="text-sm text-muted-foreground">Your role does not have access to inventory.</p> : list.isError ? <ErrorNote error={list.error} /> : list.isPending ? <Skeleton className="h-32" /> : rows.length === 0 ? <EmptyState icon={WarehouseIcon} title="No warehouses yet" body="Add the godowns or stores where you keep stock." /> : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map((w) => <div key={w.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-lg border bg-card p-4">
      <div className="min-w-0"><p className="truncate font-medium">{w.name}</p><p className="text-xs text-muted-foreground">{[w.address, w.city].filter(Boolean).join(", ") || "No address"}</p></div>
      <div className="flex">{can("inventory", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit warehouse ${w.name}`} onClick={() => { setEditing(w); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("inventory", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete warehouse ${w.name}`} onClick={() => setDeleting(w)}><Trash2 className="size-4" /></Button>}</div>
    </div>)}</div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{editing ? "Edit warehouse" : "Add warehouse"}</DialogTitle><DialogDescription>Items can be assigned to a warehouse.</DialogDescription></DialogHeader>{open && <WarehouseForm warehouse={editing} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>Warehouses that still hold items can't be removed.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
