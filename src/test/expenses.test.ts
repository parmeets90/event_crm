import { describe, expect, it } from "vitest";
import { expenseTotals } from "@/lib/expenses";

describe("expense ledger totals", () => {
  it("counts paid and unpaid expenses in recorded costs", () => {
    expect(expenseTotals([{ amount: 4000, is_paid: true }, { amount: 6000, is_paid: false }], 15000)).toEqual({ total: 10000, paid: 4000, unpaid: 6000, remaining: 5000 });
  });
  it("keeps budget overspend negative", () => {
    expect(expenseTotals([{ amount: 12000, is_paid: false }], 10000).remaining).toBe(-2000);
  });
  it("does not invent a budget for the global ledger", () => {
    expect(expenseTotals([])).toEqual({ total: 0, paid: 0, unpaid: 0, remaining: null });
  });
});