import { describe, expect, it } from "vitest";
import { stockAfter } from "@/lib/inventory";

describe("stockAfter", () => {
  it("adds stock in", () => expect(stockAfter(10, "in", 5)).toBe(15));
  it("removes stock out", () => expect(stockAfter(10, "out", 4)).toBe(6));
  it("refuses removing more than owned", () => expect(stockAfter(3, "out", 4)).toBeNull());
  it("transfer keeps quantity", () => expect(stockAfter(10, "transfer", 10)).toBe(10));
});

import { maintenanceOverdue } from "@/lib/inventory";
describe("maintenanceOverdue", () => {
  it("flags repairs past expected return", () => expect(maintenanceOverdue("in_repair", "2026-12-01", "2026-12-10")).toBe(true));
  it("ignores returned items", () => expect(maintenanceOverdue("returned", "2026-12-01", "2026-12-10")).toBe(false));
  it("ignores repairs without a date", () => expect(maintenanceOverdue("in_repair", null, "2026-12-10")).toBe(false));
});
