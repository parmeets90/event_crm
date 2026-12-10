import type { QuoteTotals } from "@/lib/quote-math";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

export function TotalsPanel({ t, currency, showInternal, intra, advancePercent }: { t: QuoteTotals; currency: string; showInternal: boolean; intra: boolean; advancePercent: number }) {
  const m = (v: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: 2 }).format(v);
  return (
    <dl className="grid gap-1.5 text-sm">
      <Row k="Subtotal" v={m(t.subtotal)} />
      {t.discount > 0 && <Row k="Discount" v={`− ${m(t.discount)}`} />}
      <Row k="Taxable amount" v={m(t.taxable)} />
      {intra ? <><Row k="CGST" v={m(t.cgst)} /><Row k="SGST" v={m(t.sgst)} /></> : <Row k="IGST" v={m(t.igst)} />}
      {t.byRate.filter((r) => r.rate > 0).map((r) => <Row key={r.rate} muted k={`  GST ${r.rate}% on ${formatMoney(r.taxable, currency)}`} v={m(r.tax)} />)}
      <Row strong k="Total" v={m(t.total)} />
      {advancePercent > 0 && <><Row k={`Advance (${advancePercent}%)`} v={m(t.advance)} /><Row k="Balance payable" v={m(t.balance)} /></>}
      {showInternal && (
        <div className="mt-3 grid gap-1.5 rounded-lg bg-muted/50 p-3 text-xs">
          <p className="font-medium">Internal — never shown to the client</p>
          <Row k="Internal cost" v={m(t.internalCost)} />
          <Row k="Margin" v={`${m(t.margin)}${t.taxable > 0 ? ` (${Math.round((t.margin / t.taxable) * 100)}%)` : ""}`} />
        </div>
      )}
    </dl>
  );
}

function Row({ k, v, strong, muted }: { k: string; v: string; strong?: boolean; muted?: boolean }) {
  return <div className={cn("flex justify-between gap-4", strong && "border-t pt-2 font-display text-base font-semibold", muted && "text-muted-foreground")}><dt>{k}</dt><dd className="tabular-nums">{v}</dd></div>;
}
