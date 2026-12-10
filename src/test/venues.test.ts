import { describe, expect, it } from "vitest";
import { exceedsCapacity, overlapsBooking } from "@/lib/venues";

describe("venue booking warnings", () => {
  it("flags guests over known capacity, not equal or unknown", () => {
    expect(exceedsCapacity(100, 101)).toBe(true);
    expect(exceedsCapacity(100, 100)).toBe(false);
    expect(exceedsCapacity(null, 200)).toBe(false);
  });
  it("flags inclusive overlap but not separate dates", () => {
    const booking = { start_date: "2026-12-10", end_date: "2026-12-11" };
    expect(overlapsBooking(booking, { start_date: "2026-12-11", end_date: "2026-12-12" })).toBe(true);
    expect(overlapsBooking(booking, { start_date: "2026-12-12", end_date: "2026-12-13" })).toBe(false);
  });
});