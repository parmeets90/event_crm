import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorNote } from "@/components/app/ui";
import { GST_STATES } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { lineNet } from "@/lib/quote-math";
import { paidForInvoice } from "@/lib/invoices";

export const Route = createFileRoute("/_authenticated/print/invoice/$invoiceId")({
  head: () => ({ meta: [{ title: "Invoice" }, { name: "robots", content: "noindex" }] }),
  component: PrintInvoice,
});

function PrintInvoice() {
  const { invoiceId } = Route.useParams();
  const query = useQuery({
    queryKey: ["invoice-print", invoiceId],
    queryFn: async () => {
      const invoice = await supabase.from("invoices").select("*, client:clients(full_name, company_name, billing_address, gstin, phone, email), event:events(name)").eq("id", invoiceId).maybeSingle();
      if (invoice.error) throw invoice.error;
      if (!invoice.data) throw new Error("This invoice doesn't exist or you don't have access to it.");
      const [items, org, settings, payments] = await Promise.all([
        supabase.from("invoice_items").select("description, sac_code, quantity, unit_price, discount_percent, gst_rate").eq("invoice_id", invoiceId).order("sort_order"),
        supabase.from("organizations").select("name, email, phone, website, address_line, city, state, postal_code").eq("id", invoice.data.organization_id).single(),
        supabase.from("organization_settings").select("gstin, gst_registered, state_code, currency, invoice_prefix").eq("organization_id", invoice.data.organization_id).maybeSingle(),
        supabase.from("payments").select("invoice_id, amount").eq("invoice_id", invoiceId),
      ]);
      if (items.error) throw items.error;
      if (org.error) throw org.error;
      if (settings.error) throw settings.error;
      if (payments.error) throw payments.error;
      return { invoice: invoice.data, items: items.data ?? [], org: org.data, settings: settings.data, payments: payments.data ?? [] };
    },
  });
  if (query.isError) return <div className="p-8"><ErrorNote error={query.error} /></div>;
  if (query.isPending) return <div className="p-8"><Skeleton className="h-96" /></div>;
  const { invoice, items, org, settings, payments } = query.data;
  const currency = settings?.currency ?? "INR";
  const intra = !invoice.place_of_supply || !settings?.state_code || invoice.place_of_supply === settings.state_code;
  const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: 2 }).format(value);
  const paid = paidForInvoice(payments, invoice.id);
  const place = GST_STATES.find((state) => state.value === (invoice.place_of_supply ?? settings?.state_code))?.label;
  const invoiceCode = `${settings?.invoice_prefix ?? "INV"}-${String(invoice.invoice_number).padStart(4, "0")}`;
  return <div className="min-h-screen bg-muted/40 py-8 print:bg-white print:py-0">
    <div className="mx-auto mb-4 flex max-w-3xl justify-end px-4 print:hidden"><Button onClick={() => window.print()}><Printer className="size-4" /> Print / save as PDF</Button></div>
    <article className="mx-auto max-w-3xl bg-white p-8 text-[#17191E] shadow-sm print:max-w-none print:p-0 print:shadow-none sm:p-12">
      <header className="flex flex-wrap justify-between gap-6 border-b pb-6">
        <div className="min-w-0"><p className="font-display text-xl font-semibold">{org.name}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{[org.address_line, org.city, org.state, org.postal_code].filter(Boolean).join(", ")}<br />{[org.phone, org.email, org.website].filter(Boolean).join(" · ")}{settings?.gstin ? <><br />GSTIN {settings.gstin}</> : null}</p></div>
        <div className="text-right"><p className="font-display text-2xl font-semibold tracking-tight">{settings?.gst_registered ? "Tax invoice" : "Invoice"}</p><p className="text-sm">{invoiceCode}</p><p className="text-xs text-muted-foreground">Issued {formatDate(invoice.issue_date)}<br />Due {formatDate(invoice.due_date)}</p>{invoice.status === "cancelled" && <p className="mt-2 text-sm font-semibold text-destructive">CANCELLED</p>}</div>
      </header>
      <section className="grid gap-4 py-6 sm:grid-cols-2">
        <div><p className="text-xs uppercase tracking-wide text-muted-foreground">Billed to</p>{invoice.client ? <p className="mt-1 text-sm leading-5"><span className="font-medium">{invoice.client.full_name}</span>{invoice.client.company_name ? <><br />{invoice.client.company_name}</> : null}{invoice.client.billing_address ? <><br />{invoice.client.billing_address}</> : null}{invoice.client.gstin ? <><br />GSTIN {invoice.client.gstin}</> : null}</p> : <p className="mt-1 text-sm">—</p>}</div>
        <div className="sm:text-right"><p className="text-xs uppercase tracking-wide text-muted-foreground">For</p><p className="mt-1 text-sm font-medium">{invoice.title}</p>{invoice.event?.name && <p className="text-xs text-muted-foreground">{invoice.event.name}</p>}{place && <p className="text-xs text-muted-foreground">Place of supply: {place}</p>}</div>
      </section>
      <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm print:min-w-0">
        <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2 pr-2">Description</th><th className="py-2 pr-2">SAC</th><th className="py-2 pr-2 text-right">Qty</th><th className="py-2 pr-2 text-right">Rate</th><th className="py-2 pr-2 text-right">Disc.</th><th className="py-2 pr-2 text-right">GST</th><th className="py-2 text-right">Amount</th></tr></thead>
        <tbody>{items.map((item, index) => <tr key={index} className="border-b align-top"><td className="py-2 pr-2">{item.description}</td><td className="py-2 pr-2 text-muted-foreground">{item.sac_code ?? ""}</td><td className="py-2 pr-2 text-right tabular-nums">{item.quantity}</td><td className="py-2 pr-2 text-right tabular-nums">{money(item.unit_price)}</td><td className="py-2 pr-2 text-right">{item.discount_percent ? `${item.discount_percent}%` : "—"}</td><td className="py-2 pr-2 text-right">{item.gst_rate}%</td><td className="py-2 text-right tabular-nums">{money(lineNet(item))}</td></tr>)}</tbody>
      </table></div>
      <div className="mt-6 ml-auto max-w-xs"><dl className="grid gap-1.5 text-sm">
        <TotalRow label="Subtotal" value={money(invoice.subtotal)} />
        {invoice.discount_amount > 0 && <TotalRow label="Discount" value={`− ${money(invoice.discount_amount)}`} />}
        <TotalRow label="Taxable amount" value={money(invoice.taxable_amount)} />
        {intra ? <><TotalRow label="CGST" value={money(invoice.cgst)} /><TotalRow label="SGST" value={money(invoice.sgst)} /></> : <TotalRow label="IGST" value={money(invoice.igst)} />}
        <TotalRow label="Invoice total" value={money(invoice.total)} strong />
        <TotalRow label="Received" value={money(paid)} />
        <TotalRow label="Balance due" value={money(Math.max(0, invoice.total - paid))} strong />
      </dl></div>
      {invoice.notes && <section className="mt-8 text-sm"><p className="mb-1 font-semibold">Note</p><p className="whitespace-pre-wrap">{invoice.notes}</p></section>}
      {invoice.terms && <section className="mt-6 text-sm"><p className="mb-1 font-semibold">Terms & conditions</p><p className="whitespace-pre-wrap text-muted-foreground">{invoice.terms}</p></section>}
      <p className="mt-10 border-t pt-4 text-center text-xs text-muted-foreground">Amounts in {currency}. Receipts shown are manually recorded payments.</p>
    </article>
  </div>;
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className={`flex justify-between gap-4 ${strong ? "border-t pt-2 font-display text-base font-semibold" : ""}`}><dt>{label}</dt><dd className="tabular-nums">{value}</dd></div>;
}
