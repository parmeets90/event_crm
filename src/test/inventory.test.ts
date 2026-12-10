import { describe, expect, it } from "vitest";
import { availableFor } from "@/lib/inventory";

const r = (id: string, quantity: number, start_date: string, end_date: string, status = "reserved") => ({ id, quantity, start_date, end_date, status });
describe("inventory availability", () => {
  it("subtracts overlapping active reservations on the busiest day", () => {
    expect(availableFor(100, [r("a", 40, "2026-12-20", "2026-12-21"), r("b", 30, "2026-12-21", "2026-12-22")], "2026-12-20", "2026-12-22")).toBe(30);
  });
  it("ignores returned, cancelled and non-overlapping reservations", () => {
    expect(availableFor(10, [r("a", 10, "2026-12-01", "2026-12-02"), r("b", 5, "2026-12-20", "2026-12-20", "returned"), r("c", 5, "2026-12-20", "2026-12-20", "cancelled")], "2026-12-20", "2026-12-20")).toBe(10);
  });
  it("excludes the reservation being edited", () => {
    expect(availableFor(10, [r("a", 8, "2026-12-20", "2026-12-20")], "2026-12-20", "2026-12-20", "a")).toBe(10);
  });
});
