import type { Database } from "@/integrations/supabase/types";
export type Venue = Database["public"]["Tables"]["venues"]["Row"];
export type VenueBooking = Database["public"]["Tables"]["venue_bookings"]["Row"];
export { BOOKING_STATUSES, bookingStatusLabel, bookingTotals, overlapsBooking } from "@/lib/vendors";
export function exceedsCapacity(capacity: number | null, guests: number | null) {
  return capacity !== null && guests !== null && guests > capacity;
}
