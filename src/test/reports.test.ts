import { describe, expect, it } from "vitest";
import { bySource, isBilled, leadFunnel, monthly } from "@/lib/reports";

describe("reports", () => {
  it("win rate uses only won and lost leads", () => {
    const f = leadFunnel([{ stage: "won", source: "website", created_at: "" }, { stage: "lost", source: null, created_at: "" }, { stage: "new", source: "website", created_at: "" }, { stage: "won", source: "referral", created_at: "" }]);
    expect(f).toEqual({ total: 4, won: 2, lost: 1, open: 1, winRate: 67 });
    expect(leadFunnel([{ stage: "new", source: null, created_at: "" }]).winRate).toBeNull();
  });
  it("groups sources by lead count", () => {
    expect(bySource([{ stage: "won", source: "website", created_at: "" }, { stage: "new", source: "website", created_at: "" }, { stage: "new", source: null, created_at: "" }])[0]).toEqual({ source: "website", leads: 2, won: 1 });
  });
  it("draft and cancelled invoices are not billed", () => {
    expect([isBilled("draft"), isBilled("cancelled"), isBilled("issued"), isBilled("paid")]).toEqual([false, false, true, true]);
  });
  it("fills every month across a year boundary", () => {
    const rows = monthly([{ date: "2026-12-05", amount: 500 }], [{ date: "2027-01-02", amount: 200 }], "2026-11-15", "2027-01-31");
    expect(rows).toEqual([{ month: "2026-11", received: 0, spent: 0 }, { month: "2026-12", received: 500, spent: 0 }, { month: "2027-01", received: 0, spent: 200 }]);
  });
});
