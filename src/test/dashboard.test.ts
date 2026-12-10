import { describe, expect, it } from "vitest";
import { summarize } from "@/lib/dashboard";

const ev = (o: Partial<Parameters<typeof summarize>[0][number]>) => ({ status: "planning", start_date: "2026-12-20", estimated_revenue: 0, actual_expenses: 0, estimated_expenses: 0, budget: 0, ...o });

describe("summarize", () => {
  it("excludes cancelled events from revenue and counts conversion from closed leads only", () => {
    const s = summarize(
      [ev({ estimated_revenue: 100000 }), ev({ status: "cancelled", estimated_revenue: 50000 }), ev({ status: "completed", start_date: "2026-11-01", estimated_revenue: 20000 })],
      [{ stage: "won", created_at: "2026-12-01T00:00:00Z" }, { stage: "lost", created_at: "2026-11-01T00:00:00Z" }, { stage: "new", created_at: "2026-12-05T00:00:00Z" }],
      new Date("2026-12-09T12:00:00Z"),
    );
    expect(s.estRevenue).toBe(120000);
    expect(s.conversionRate).toBe(50);
    expect(s.activeEvents).toBe(1);
    expect(s.upcomingEvents).toBe(1);
  });
  it("flags events whose actual expenses exceed budget", () => {
    const s = summarize([ev({ budget: 1000, actual_expenses: 1500 })], [], new Date("2026-12-09"));
    expect(s.overBudget).toBe(1);
    expect(s.conversionRate).toBeNull();
  });
});
