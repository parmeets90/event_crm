import { describe, expect, it } from "vitest";
import { quoteTotals } from "@/lib/quote-math";

const line = (o: Partial<Parameters<typeof quoteTotals>[0][number]> = {}) => ({ quantity: 1, unit_price: 0, unit_cost: 0, discount_percent: 0, gst_rate: 18, is_optional: false, ...o });

describe("quotation totals", () => {
  it("applies line discounts before the subtotal", () => {
    const t = quoteTotals([line({ quantity: 2, unit_price: 1000, discount_percent: 10 })], { discount: 0, intraState: true, advancePercent: 0 });
    expect(t.subtotal).toBe(1800);
  });
  it("splits GST into CGST+SGST within the state and IGST across states", () => {
    const l = [line({ unit_price: 10000 })];
    expect(quoteTotals(l, { discount: 0, intraState: true, advancePercent: 0 })).toMatchObject({ cgst: 900, sgst: 900, igst: 0, total: 11800 });
    expect(quoteTotals(l, { discount: 0, intraState: false, advancePercent: 0 })).toMatchObject({ cgst: 0, sgst: 0, igst: 1800, total: 11800 });
  });
  it("taxes the amount after the document discount", () => {
    const t = quoteTotals([line({ unit_price: 10000 })], { discount: 1000, intraState: false, advancePercent: 0 });
    expect(t).toMatchObject({ taxable: 9000, igst: 1620, total: 10620 });
  });
  it("leaves optional lines out of totals", () => {
    const t = quoteTotals([line({ unit_price: 5000 }), line({ unit_price: 9999, is_optional: true })], { discount: 0, intraState: true, advancePercent: 0 });
    expect(t.subtotal).toBe(5000);
  });
  it("computes advance, balance and margin", () => {
    const t = quoteTotals([line({ unit_price: 10000, unit_cost: 6000, gst_rate: 0 })], { discount: 0, intraState: true, advancePercent: 30 });
    expect(t).toMatchObject({ advance: 3000, balance: 7000, margin: 4000 });
  });
});
