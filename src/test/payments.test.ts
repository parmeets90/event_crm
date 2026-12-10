import { describe, expect, it } from "vitest";
import { milestoneStatus, paidForMilestone, scheduleTotals } from "@/lib/payments";

describe("payment milestones", () => {
  it("marks a milestone paid only when linked receipts cover its amount", () => {
    expect(milestoneStatus(10000, 10000, "2026-12-01", "2026-12-10")).toBe("paid");
    expect(milestoneStatus(10000, 4000, "2026-12-20", "2026-12-10")).toBe("partial");
    expect(milestoneStatus(10000, 4000, "2026-12-01", "2026-12-10")).toBe("overdue");
    expect(milestoneStatus(10000, 0, "2026-12-20", "2026-12-10")).toBe("due");
  });

  it("keeps unlinked receipts in received money but not in a milestone's paid amount", () => {
    const payments = [
      { milestone_id: "m1", amount: 5000 },
      { milestone_id: null, amount: 1500 },
    ];
    expect(paidForMilestone(payments, "m1")).toBe(5000);
    expect(scheduleTotals([{ id: "m1", amount: 10000, due_date: "2026-12-01" }], payments, "2026-12-10")).toEqual({ scheduled: 10000, received: 6500, outstanding: 5000, overdue: 5000 });
  });
});
