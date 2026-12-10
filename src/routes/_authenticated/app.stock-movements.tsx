import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useWarehouses } from "@/components/app/inventory/ItemForm";
import { MovementForm } from "@/components/app/inventory/MovementForm";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { formatDate } from "@/lib/format";
import { MOVEMENT_KINDS, MOVEMENT_REASONS } from "@/lib/inventory";

export const Route = createFileRoute("/_authenticated/app/stock-movements")({
  head: () => ({ meta: [
    { title: "Stock Movements · EventFlow" },
    { name: "description", content: "A permanent log of stock coming in, going out and moving between warehouses." },
    { property: "og:title", content: "Stock Movements · EventFlow" },
    { property: "og:description", content: "Track inventory stock in, stock out and transfers." },
  ] }),
  component: MovementsPage,
});

const REASON_LABEL = new Map(Object.values(MOVEMENT_REASONS).flat().map((r) => [r.value, r.label]));

function MovementsPage() {
  const { orgId, can } = useOrg();
  const today = useToday();
  const warehouses = useWarehouses();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("");
  const allowed = can("inventory", "view");
  const data = useQuery({
    queryKey: ["stock-movements", orgId],
    queryFn: async () => {
      const [m, i] = await Promise.all([
        supabase.from("stock_movements").select("*").eq("organization_id", orgId).order("movement_date", { ascending: false }).order("created_at", { ascending: false }).limit(500),
        supabase.from("inventory_items").select("*").eq("organization_id", orgId).order("name"),
      ]);
      if (m.error) throw m.error;
      if (i.error) throw i.error;
      return { movements: m.data ?? [], items: i.data ?? [] };
    },
    enabled: allowed,
  });
  const items = data.data?.items ?? [];
  const itemOf = (id: string) => items.find((i) => i.id === id);
  const wh = (id: string | null) => warehouses.data?.find((w) => w.id === id)?.name ?? "No warehouse";
  const rows = (data.data?.movements ?? []).filter((m) => kind === "" || m.kind === kind);
  return <>
    <PageHeader title="Stock Movements" subtitle="Stock in, stock out and transfers. Each entry updates the item's stock." actions={can("inventory", "edit") && items.length > 0 ? <Button onClick={() => setOpen(true)}><Plus className="size-4" /> Record movement</Button> : undefined} />
    {!allowed ? <p className="text-sm text-muted-foreground">Your role does not have access to inventory.</p> : <section className="grid gap-4">
      <div className="w-48"><NativeSelect aria-label="Filter type" value={kind} placeholder="All types" options={MOVEMENT_KINDS} onChange={(e) => setKind(e.target.value)} /></div>
      {data.isError ? <ErrorNote error={data.error} /> : data.isPending ? <Skeleton className="h-40" /> : items.length === 0 ? <EmptyState icon={ArrowLeftRight} title="No inventory yet" body="Add items on the Inventory page first, then record stock movements here." /> : rows.length === 0 ? <EmptyState icon={ArrowLeftRight} title="No movements recorded" body="Record purchases, damage, losses and warehouse transfers to keep stock accurate." /> : <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Date</th><th className="font-medium">Item</th><th className="font-medium">Type</th><th className="font-medium">Details</th><th className="text-right font-medium">Quantity</th></tr></thead><tbody className="divide-y">{rows.map((m) => {
        const it = itemOf(m.item_id);
        return <tr key={m.id}>
          <td className="py-4">{formatDate(m.movement_date)}</td>
          <td><p className="font-medium">{it?.name ?? "—"}</p>{m.notes && <p className="text-xs text-muted-foreground">{m.notes}</p>}</td>
          <td><Pill tone={m.kind === "in" ? "success" : m.kind === "out" ? "danger" : "neutral"}>{MOVEMENT_KINDS.find((k) => k.value === m.kind)?.label}</Pill></td>
          <td className="text-muted-foreground">{m.kind === "transfer" ? `${wh(m.from_warehouse_id)} → ${wh(m.to_warehouse_id)}` : (m.reason && REASON_LABEL.get(m.reason)) ?? "—"}</td>
          <td className="text-right font-medium">{m.kind === "in" ? "+" : m.kind === "out" ? "−" : ""}{m.quantity} {it?.unit}</td>
        </tr>;
      })}</tbody></table></div>}
    </section>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Record movement</DialogTitle><DialogDescription>Stock out can't go below what is already reserved for upcoming events.</DialogDescription></DialogHeader>{open && <MovementForm items={items.filter((i) => i.is_active)} warehouses={warehouses.data ?? []} today={today} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
  </>;
}
