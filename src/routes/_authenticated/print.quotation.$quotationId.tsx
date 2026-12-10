import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorNote } from "@/components/app/ui";
import { TotalsPanel } from "@/components/app/quote/TotalsPanel";
import { GST_STATES } from "@/lib/constants";
import { code, formatDate } from "@/lib/format";
import { lineNet, quoteTotals } from "@/lib/quote-math";

export const Route = createFileRoute("/_authenticated/print/quotation/$quotationId")({
  head: () => ({ meta: [{ title: "Quotation" }, { name: "robots", content: "noindex" }] }),
  component: PrintQuotation,
});

function PrintQuotation() {
  const { quotationId } = Route.useParams();
  const q = useQuery({
    queryKey: ["quotation-print", quotationId],
    queryFn: async () => {
      const qt = await supabase.from("quotations").select("*, client:clients(full_name, company_name, billing_address, gstin, phone, email)").eq("id", quotationId).maybeSingle();
      if (qt.error) throw qt.error;
      if (!qt.data) throw new Error("This quotation doesn't exist or you don't have access to it.");
      const [items, org, st] = await Promise.all([
        supabase.from("quotation_items").select("description, sac_code, quantity, unit_price, discount_percent, gst_rate, is_optional, unit_cost").eq("quotation_id", quotationId).order("sort_order"),
        supabase.from("organizations").select("name, email, phone, website, address_line, city, state, postal_code").eq("id", qt.data.organization_id).single(),
        supabase.from("organization_settings").select("gstin, state_code, currency").eq("organization_id", qt.data.organization_id).maybeSingle(),
      ]);
      if (items.error) throw items.error;
      if (org.error) throw org.error;
      return { qt: qt.data, items: items.data ?? [], org: org.data, st: st.data };
    },
  });
  if (q.isError) return <div className="p-8"><ErrorNote error={q.error} /></div>;
  if (q.isPending) return <div className="p-8"><Skeleton className="h-96" /></div>;
  const { qt, items, org, st } = q.data;
  const currency = st?.currency ?? "INR";
  const intra = !qt.place_of_supply || !st?.state_code || qt.place_of_supply === st.state_code;
  const t = quoteTotals(items, { discount: qt.discount_amount, intraState: intra, advancePercent: qt.advance_percent });
  const m = (v: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: 2 }).format(v);
  const billed = items.filter((i) => !i.is_optional), optional = items.filter((i) => i.is_optional);
  const pos = GST_STATES.find((s) => s.value === (qt.place_of_supply ?? st?.state_code))?.label;
  return (
    <div className="min-h-screen bg-muted/40 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-3xl justify-end px-4 print:hidden"><Button onClick={() => window.print()}><Printer className="size-4" /> Print / save as PDF</Button></div>
      <article className="mx-auto max-w-3xl bg-white p-8 text-[#17191E] shadow-sm print:max-w-none print:p-0 print:shadow-none sm:p-12">
        <header className="flex flex-wrap justify-between gap-6 border-b pb-6">
          <div className="min-w-0">
            <p className="font-display text-xl font-semibold">{org.name}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">{[org.address_line, org.city, org.state, org.postal_code].filter(Boolean).join(", ")}<br />{[org.phone, org.email, org.website].filter(Boolean).join(" · ")}{st?.gstin ? <><br />GSTIN {st.gstin}</> : null}</p>
          </div>
          <div className="text-right">
            <p className="font-display text-2xl font-semibold tracking-tight">Quotation</p>
            <p className="text-sm">{code("Q", qt.quotation_number)}{qt.version > 1 ? ` · v${qt.version}` : ""}</p>
            <p className="text-xs text-muted-foreground">Issued {formatDate(qt.issue_date)}{qt.valid_until ? ` · valid until ${formatDate(qt.valid_until)}` : ""}</p>
          </div>
        </header>
        <section className="grid gap-4 py-6 sm:grid-cols-2">
          <div><p className="text-xs uppercase tracking-wide text-muted-foreground">Prepared for</p>{qt.client ? <p className="mt-1 text-sm leading-5"><span className="font-medium">{qt.client.full_name}</span>{qt.client.company_name ? <><br />{qt.client.company_name}</> : null}{qt.client.billing_address ? <><br />{qt.client.billing_address}</> : null}{qt.client.gstin ? <><br />GSTIN {qt.client.gstin}</> : null}</p> : <p className="mt-1 text-sm">—</p>}</div>
          <div className="sm:text-right"><p className="text-xs uppercase tracking-wide text-muted-foreground">For</p><p className="mt-1 text-sm font-medium">{qt.title}</p>{pos && <p className="text-xs text-muted-foreground">Place of supply: {pos}</p>}</div>
        </section>
        <Lines rows={billed} m={m} />
        <div className="mt-6 ml-auto max-w-xs"><TotalsPanel t={t} currency={currency} showInternal={false} intra={intra} advancePercent={qt.advance_percent} /></div>
        {optional.length > 0 && <section className="mt-8"><p className="mb-2 text-sm font-semibold">Optional add-ons (not included in total)</p><Lines rows={optional} m={m} /></section>}
        {qt.notes && <section className="mt-8 text-sm"><p className="mb-1 font-semibold">Note</p><p className="whitespace-pre-wrap">{qt.notes}</p></section>}
        {qt.terms && <section className="mt-6 text-sm"><p className="mb-1 font-semibold">Terms & conditions</p><p className="whitespace-pre-wrap text-muted-foreground">{qt.terms}</p></section>}
        <p className="mt-10 border-t pt-4 text-center text-xs text-muted-foreground">Amounts in {currency}. This is a quotation, not a tax invoice.</p>
      </article>
    </div>
  );
}

interface PrintLine { description: string; sac_code: string | null; quantity: number; unit_price: number; discount_percent: number; gst_rate: number }
function Lines({ rows, m }: { rows: PrintLine[]; m: (v: number) => string }) {
  return (
    <table className="w-full text-sm">
      <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-2">Description</th><th className="py-2 pr-2">SAC</th><th className="py-2 pr-2 text-right">Qty</th><th className="py-2 pr-2 text-right">Rate</th><th className="py-2 pr-2 text-right">Disc.</th><th className="py-2 pr-2 text-right">GST</th><th className="py-2 text-right">Amount</th></tr></thead>
      <tbody>{rows.map((i, n) => <tr key={n} className="border-b align-top"><td className="py-2 pr-2">{i.description}</td><td className="py-2 pr-2 text-muted-foreground">{i.sac_code ?? ""}</td><td className="py-2 pr-2 text-right tabular-nums">{i.quantity}</td><td className="py-2 pr-2 text-right tabular-nums">{m(i.unit_price)}</td><td className="py-2 pr-2 text-right">{i.discount_percent ? `${i.discount_percent}%` : "—"}</td><td className="py-2 pr-2 text-right">{i.gst_rate}%</td><td className="py-2 text-right tabular-nums">{m(lineNet(i))}</td></tr>)}</tbody>
    </table>
  );
}
