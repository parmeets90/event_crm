/** Quotation and invoice totals. Mirrors public.recalc_quotation / recalc_invoice; database figures are authoritative. */
export interface QuoteLine { quantity: number; unit_price: number; unit_cost: number; discount_percent: number; gst_rate: number; is_optional: boolean }
export interface QuoteTotals { subtotal: number; discount: number; taxable: number; cgst: number; sgst: number; igst: number; total: number; internalCost: number; margin: number; advance: number; balance: number; byRate: { rate: number; taxable: number; tax: number }[] }

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const lineNet = (l: Pick<QuoteLine, "quantity" | "unit_price" | "discount_percent">) => l.quantity * l.unit_price * (1 - l.discount_percent / 100);

export function quoteTotals(lines: readonly QuoteLine[], opts: { discount: number; intraState: boolean; advancePercent: number }): QuoteTotals {
  const billed = lines.filter((l) => !l.is_optional);
  const sub = billed.reduce((s, l) => s + lineNet(l), 0);
  const disc = Math.min(Math.max(opts.discount, 0), sub);
  const factor = sub > 0 ? (sub - disc) / sub : 0;
  const rates = new Map<number, { taxable: number; tax: number }>();
  let tax = 0;
  for (const l of billed) {
    const t = lineNet(l) * factor, x = (t * l.gst_rate) / 100;
    tax += x;
    const cur = rates.get(l.gst_rate) ?? { taxable: 0, tax: 0 };
    rates.set(l.gst_rate, { taxable: cur.taxable + t, tax: cur.tax + x });
  }
  const half = r2(tax / 2);
  const cgst = opts.intraState ? half : 0, sgst = cgst, igst = opts.intraState ? 0 : r2(tax);
  const taxable = r2(sub - disc), total = r2(taxable + cgst + sgst + igst);
  const internalCost = r2(billed.reduce((s, l) => s + l.quantity * l.unit_cost, 0));
  const advance = r2((total * opts.advancePercent) / 100);
  return {
    subtotal: r2(sub), discount: r2(disc), taxable, cgst, sgst, igst, total, internalCost, margin: r2(taxable - internalCost), advance, balance: r2(total - advance),
    byRate: [...rates.entries()].toSorted((a, b) => a[0] - b[0]).map(([rate, v]) => ({ rate, taxable: r2(v.taxable), tax: r2(v.tax) })),
  };
}
