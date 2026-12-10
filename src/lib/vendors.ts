import type { Database } from "@/integrations/supabase/types";

export type Vendor = Database["public"]["Tables"]["vendors"]["Row"];
export type VendorBooking = Database["public"]["Tables"]["vendor_bookings"]["Row"];
export const VENDOR_CATEGORIES = [
  { value: "decor", label: "Décor" },
  { value: "catering", label: "Catering" },
  { value: "photography", label: "Photography & video" },
  { value: "sound_light", label: "Sound & lighting" },
  { value: "entertainment", label: "Entertainment" },
  { value: "transport", label: "Transport" },
  { value: "venue", label: "Venue" },
  { value: "other", label: "Other" },
];
export const BOOKING_STATUSES = [
  { value: "requested", label: "Requested" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];
export const categoryLabel = (value: string) => VENDOR_CATEGORIES.find((c) => c.value === value)?.label ?? value;
export const bookingStatusLabel = (value: string) => BOOKING_STATUSES.find((s) => s.value === value)?.label ?? value;

/** Committed = confirmed + completed; requested is pending; cancelled counts nowhere. */
export function bookingTotals(rows: readonly Pick<VendorBooking, "amount" | "status">[]) {
  let committed = 0, pending = 0;
  for (const row of rows) {
    if (row.status === "confirmed" || row.status === "completed") committed += row.amount;
    else if (row.status === "requested") pending += row.amount;
  }
  return { committed, pending };
}

/** Bookings of the same vendor whose date ranges overlap (excluding cancelled). */
export function overlapsBooking(a: Pick<VendorBooking, "start_date" | "end_date">, b: Pick<VendorBooking, "start_date" | "end_date">) {
  if (!a.start_date || !b.start_date) return false;
  const aEnd = a.end_date ?? a.start_date, bEnd = b.end_date ?? b.start_date;
  return a.start_date <= bEnd && b.start_date <= aEnd;
}
