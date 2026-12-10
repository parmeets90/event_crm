import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Wrench } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { fdText } from "@/lib/form-data";
import { formatDate, formatMoney } from "@/lib/format";
import { MAINTENANCE_STATUSES, maintenanceOverdue, type InventoryItem } from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/app/maintenance")({
  head: () => ({ meta: [
    { title: "Maintenance · EventFlow" },
    { name: "description", content: "Items sent for repair, when they're due back and what repairs cost." },
    { property: "og:title", content: "Maintenance · EventFlow" },
    { property: "og:description", content: "Track inventory repairs and returns." },
  ] }),
  component: MaintenancePage,
});

function MaintenancePage() {
  const { orgId, can } = useOrg();
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("in_repair");
  const allowed = can("inventory", "view");
  const data = useQuery({
    queryKey: ["maintenance", orgId],
    queryFn: async () => {
      const [m, i] = await Promise.all([
        supabase.from("maintenance_records").select("*").eq("organization_id", orgId).order("sent_on", { ascending: false }),
        supabase.from("inventory_items").select("*").eq("organization_id", orgId).order("name"),
      ]);
      if (m.error) throw m.error;
      if (i.error) throw i.error;
      return { records: m.data ?? [], items: i.data ?? [] };
    },
    enabled: allowed,
  });
  const items = data.data?.items ?? [];
  const rows = (data.data?.records ?? []).filter((r) => status === "" || r.status === status);
  const openCount = (data.data?.records ?? []).filter((r) => r.status === "in_repair").length;
  return <>
    <PageHeader title="Maintenance" subtitle={`${openCount} ${openCount === 1 ? "repair" : "repairs"} open. Items in repair are out of stock until returned.`} actions={can("inventory", "edit") && items.length > 0 ? <Button onClick={() => setOpen(true)}><Plus className="size-4" /> Send for repair</Button> : undefined} />
    {!allowed ? <p className="text-sm text-muted-foreground">Your role does not have access to inventory.</p> : <section className="grid gap-4">
      <div className="w-48"><NativeSelect aria-label="Filter status" value={status} placeholder="All statuses" options={MAINTENANCE_STATUSES} onChange={(e) => setStatus(e.target.value)} /></div>
      {data.isError ? <ErrorNote error={data.error} /> : data.isPending ? <Skeleton className="h-40" /> : items.length === 0 ? <EmptyState icon={Wrench} title="No inventory yet" body="Add items on the Inventory page first." /> : rows.length === 0 ? <EmptyState icon={Wrench} title="No repairs here" body="When something breaks, send it for repair so it isn't counted as available." /> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Item</th><th className="font-medium">Issue</th><th className="font-medium">Sent</th><th className="font-medium">Due back</th><th className="text-right font-medium">Cost</th><th className="font-medium">Status</th><th /></tr></thead><tbody className="divide-y">{rows.map((r) => {
        const it = items.find((i) => i.id === r.item_id);
        const late = maintenanceOverdue(r.status, r.expected_back, today);
        return <tr key={r.id}>
          <td className="py-4"><p className="font-medium">{it?.name ?? "—"}</p><p className="text-xs text-muted-foreground">{r.quantity} {it?.unit}</p></td>
          <td><p>{r.issue}</p>{r.repairer && <p className="text-xs text-muted-foreground">{r.repairer}</p>}</td>
          <td>{formatDate(r.sent_on)}</td>
          <td className={late ? "font-medium text-destructive" : ""}>{r.returned_on ? `Returned ${formatDate(r.returned_on)}` : r.expected_back ? formatDate(r.expected_back) : "—"}</td>
          <td className="text-right">{formatMoney(r.cost)}</td>
          <td><Pill tone={r.status === "returned" ? "success" : r.status === "written_off" ? "danger" : late ? "warning" : "gold"}>{late ? "Overdue" : MAINTENANCE_STATUSES.find((s) => s.value === r.status)?.label}</Pill></td>
          <td>{r.status === "in_repair" && can("inventory", "edit") && <CloseRepair id={r.id} name={it?.name ?? "item"} today={today} />}</td>
        </tr>;
      })}</tbody></table></div>}
    </section>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Send for repair</DialogTitle><DialogDescription>These units leave stock now and come back when you mark them returned.</DialogDescription></DialogHeader>{open && <RepairForm items={items.filter((i) => i.is_active && i.quantity > 0)} today={today} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
  </>;
}

function useInvalidate() {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  return () => Promise.all(["maintenance", "inventory", "stock-movements"].map((k) => qc.invalidateQueries({ queryKey: [k, orgId] })));
}

function RepairForm({ items, today, onDone }: { items: InventoryItem[]; today: string; onDone: () => void }) {
  const { orgId } = useOrg();
  const invalidate = useInvalidate();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const item_id = fdText(fd, "item_id");
      if (!item_id) throw new Error("Choose an item.");
      const quantity = Math.trunc(num(fd, "quantity") ?? 0);
      if (quantity <= 0) throw new Error("Enter a quantity above zero.");
      const issue = fdText(fd, "issue");
      if (!issue) throw new Error("Describe the problem.");
      const sent = fdText(fd, "sent_on") || today;
      const back = str(fd, "expected_back");
      if (back && back < sent) throw new Error("Expected back can't be before the sent date.");
      const { error } = await supabase.from("maintenance_records").insert({
        organization_id: orgId, item_id, quantity, issue, repairer: str(fd, "repairer"),
        sent_on: fdText(fd, "sent_on") || today, expected_back: str(fd, "expected_back"), cost: num(fd, "cost") ?? 0, notes: str(fd, "notes"),
      }).select("id").single();
      if (error) throw error;
    },
    onSuccess: async () => { await invalidate(); toast.success("Sent for repair"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); };
  return <form className="grid gap-4" onSubmit={submit}>
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label="Item" htmlFor="mr-item" className="sm:col-span-2"><NativeSelect id="mr-item" name="item_id" placeholder="Choose item" options={items.map((i) => ({ value: i.id, label: `${i.name} (${i.quantity} ${i.unit})` }))} /></FormField>
      <FormField label="Quantity" htmlFor="mr-qty"><Input id="mr-qty" name="quantity" type="number" min={1} step={1} required /></FormField>
      <FormField label="Repairer" htmlFor="mr-rep"><Input id="mr-rep" name="repairer" placeholder="Workshop or person" /></FormField>
      <FormField label="Problem" htmlFor="mr-issue" className="sm:col-span-2"><Input id="mr-issue" name="issue" required /></FormField>
      <FormField label="Sent on" htmlFor="mr-sent"><Input id="mr-sent" name="sent_on" type="date" defaultValue={today} /></FormField>
      <FormField label="Expected back" htmlFor="mr-back"><Input id="mr-back" name="expected_back" type="date" /></FormField>
      <FormField label="Estimated cost (₹)" htmlFor="mr-cost"><Input id="mr-cost" name="cost" type="number" min={0} step="0.01" /></FormField>
    </div>
    <FormField label="Notes" htmlFor="mr-notes"><Textarea id="mr-notes" name="notes" rows={2} /></FormField>
    <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Send for repair"}</Button>
  </form>;
}

function CloseRepair({ id, name, today }: { id: string; name: string; today: string }) {
  const { orgId } = useOrg();
  const invalidate = useInvalidate();
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const next = fdText(fd, "status");
      const { error } = await supabase.from("maintenance_records").update({ status: next, returned_on: next === "returned" ? fdText(fd, "returned_on") || today : null , ...(num(fd, "cost") === null ? {} : { cost: num(fd, "cost") ?? 0 }) }).eq("id", id).eq("organization_id", orgId).select("id").single();
      if (error) throw error;
      return next;
    },
    onSuccess: async (next) => { await invalidate(); toast.success(next === "returned" ? "Returned to stock" : "Written off"); setOpen(false); },
    onError: (error) => toast.error(error.message),
  });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); };
  return <>
    <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Close repair</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Close repair for {name}</DialogTitle><DialogDescription>Returned units go back into stock. Written-off units stay out. This can't be undone.</DialogDescription></DialogHeader>
      <form className="grid gap-4" onSubmit={submit}>
        <FormField label="Outcome" htmlFor="cr-status"><NativeSelect id="cr-status" name="status" options={MAINTENANCE_STATUSES.filter((s) => s.value !== "in_repair")} /></FormField>
        <FormField label="Returned on" htmlFor="cr-date"><Input id="cr-date" name="returned_on" type="date" defaultValue={today} /></FormField>
        <FormField label="Final cost (₹)" htmlFor="cr-cost"><Input id="cr-cost" name="cost" placeholder="Leave blank to keep estimate" type="number" min={0} step="0.01" /></FormField>
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Close repair"}</Button>
      </form>
    </DialogContent></Dialog>
  </>;
}
