import type { Database } from "@/integrations/supabase/types";

export type InventoryItem = Database["public"]["Tables"]["inventory_items"]["Row"];
export type Reservation = Database["public"]["Tables"]["inventory_reservations"]["Row"];
export type Warehouse = Database["public"]["Tables"]["warehouses"]["Row"];
export const INVENTORY_CATEGORIES = [
  { value: "furniture", label: "Furniture" },
  { value: "decor", label: "Décor props" },
  { value: "fabric", label: "Fabric & drapes" },
  { value: "lighting", label: "Lighting" },
  { value: "sound", label: "Sound" },
  { value: "staging", label: "Staging" },
  { value: "other", label: "Other" },
];
export const RESERVATION_STATUSES = [
  { value: "reserved", label: "Reserved" },
  { value: "dispatched", label: "Dispatched" },
  { value: "returned", label: "Returned" },
  { value: "cancelled", label: "Cancelled" },
];
const HOLDS = new Set(["reserved", "dispatched"]);
const addDay = (d: string) => { const t = new Date(`${d}T00:00:00Z`); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };

/** Lowest free quantity on any day in [start, end]; mirrors check_inventory_reservation. */
export function availableFor(owned: number, reservations: readonly Pick<Reservation, "id" | "quantity" | "start_date" | "end_date" | "status">[], start: string, end: string, ignoreId?: string) {
  let lowest = owned;
  for (let d = start; d <= end; d = addDay(d)) {
    const held = reservations.filter((r) => r.id !== ignoreId && HOLDS.has(r.status) && r.start_date <= d && d <= r.end_date).reduce((s, r) => s + r.quantity, 0);
    lowest = Math.min(lowest, owned - held);
  }
  return Math.max(lowest, 0);
}

export const MOVEMENT_KINDS = [
  { value: "in", label: "Stock in" },
  { value: "out", label: "Stock out" },
  { value: "transfer", label: "Warehouse transfer" },
];
export const MOVEMENT_REASONS: Record<string, { value: string; label: string }[]> = {
  in: [{ value: "purchase", label: "Purchase" }, { value: "repaired", label: "Back from repair" }, { value: "found", label: "Found / recount" }],
  out: [{ value: "repair", label: "Sent for repair" }, { value: "damaged", label: "Damaged" }, { value: "lost", label: "Lost" }, { value: "sold", label: "Sold / disposed" }, { value: "recount", label: "Recount" }],
  transfer: [],
};
/** Stock after a movement; mirrors apply_stock_movement. Returns null when stock out exceeds what is owned. */
export function stockAfter(owned: number, kind: string, quantity: number): number | null {
  if (kind === "in") return owned + quantity;
  if (kind === "out") return quantity > owned ? null : owned - quantity;
  return owned;
}

export const MAINTENANCE_STATUSES = [
  { value: "in_repair", label: "In repair" },
  { value: "returned", label: "Returned" },
  { value: "written_off", label: "Written off" },
];
/** Overdue when still in repair after the expected return date. */
export function maintenanceOverdue(status: string, expectedBack: string | null, today: string) {
  return status === "in_repair" && expectedBack !== null && expectedBack < today;
}
