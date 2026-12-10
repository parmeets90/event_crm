import { describe, expect, it } from "vitest";
import { bookingTotals, overlapsBooking } from "@/lib/vendors";

describe("vendor bookings", () => {
  it("counts confirmed and completed as committed, requested as pending, ignores cancelled", () => {
    expect(bookingTotals([{ amount: 1000, status: "confirmed" }, { amount: 500, status: "completed" }, { amount: 300, status: "requested" }, { amount: 900, status: "cancelled" }])).toEqual({ committed: 1500, pending: 300 });
  });
  it("detects overlapping dates for the same vendor", () => {
    expect(overlapsBooking({ start_date: "2026-12-10", end_date: "2026-12-12" }, { start_date: "2026-12-12", end_date: null })).toBe(true);
    expect(overlapsBooking({ start_date: "2026-12-10", end_date: "2026-12-11" }, { start_date: "2026-12-12", end_date: null })).toBe(false);
  });
});
