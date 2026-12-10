import { describe, expect, it } from "vitest";
import { scoreLead } from "@/lib/lead-score";

const base = { email: null, phone: null, event_date: null, budget_max: null, guest_count: null, priority: "low" as const, source: "manual" };

describe("scoreLead", () => {
  it("scores an empty manual lead at zero", () => {
    expect(scoreLead(base)).toBe(0);
  });
  it("rewards a complete, high-budget referral lead", () => {
    expect(
      scoreLead({ ...base, email: "a@b.c", phone: "9", event_date: "2026-12-20", guest_count: 300, budget_max: 1_500_000, source: "referral", priority: "urgent" }),
    ).toBe(100);
  });
});
