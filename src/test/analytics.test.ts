import { describe, expect, it } from "vitest";
import { averageGuests, byCategory, eventProfit } from "@/lib/analytics";

const ev = (id: string, category: string | null, guest_count: number | null = null) => ({ id, name: id, start_date: "2026-01-01", status: "confirmed", category, guest_count, budget: 0 });

describe("analytics", () => {
  it("margin is money received minus recorded costs; draft invoices don't count", () => {
    const [a] = eventProfit([ev("a", "Wedding")],
      [{ event_id: "a", total: 10000, status: "issued" }, { event_id: "a", total: 5000, status: "draft" }],
      [{ event_id: "a", amount: 8000 }], [{ event_id: "a", amount: 2000 }]);
    expect(a).toMatchObject({ invoiced: 10000, received: 8000, costs: 2000, margin: 6000, marginPct: 75 });
  });
  it("no receipts means no margin percentage", () => {
    expect(eventProfit([ev("b", null)], [], [], [{ event_id: "b", amount: 500 }])[0]?.marginPct).toBeNull();
  });
  it("groups by category, blank as Uncategorised", () => {
    const rows = eventProfit([ev("a", "Wedding"), ev("b", ""), ev("c", "Wedding")], [], [{ event_id: "a", amount: 100 }, { event_id: "c", amount: 50 }], []);
    expect(byCategory(rows)).toEqual([{ category: "Wedding", events: 2, received: 150, margin: 150 }, { category: "Uncategorised", events: 1, received: 0, margin: 0 }]);
  });
  it("average guests ignores unknown counts", () => {
    expect(averageGuests([ev("a", null, 100), ev("b", null, null), ev("c", null, 200)])).toBe(150);
  });
});
