import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, FileCheck2, Plus, Printer, Save, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, ErrorNote, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField } from "@/components/app/forms/FormField";
import { LinesEditor, blankLine, type EditLine } from "@/components/app/quote/LinesEditor";
import { TotalsPanel } from "@/components/app/quote/TotalsPanel";
import { PaymentForm } from "@/components/app/finance/PaymentForm";
import { logActivity, useOrg } from "@/lib/org";
import { GST_STATES } from "@/lib/constants";
import { code, formatDate, formatMoney } from "@/lib/format";
import { quoteTotals } from "@/lib/quote-math";
import { fetchCatalogue, type CatalogQuoteLine } from "@/lib/catalogue";
import { INVOICE_STATUSES, invoiceDisplayStatus, invoiceTone, type Invoice } from "@/lib/invoices";
import { useToday } from "@/lib/use-today";

export const Route = createFileRoute("/_authenticated/app/invoices/$invoiceId")({
  head: () => ({ meta: [
    { title: "Invoice · EventFlow" },
    { name: "description", content: "Edit a GST invoice, issue it and track linked payment receipts." },
    { property: "og:title", content: "Invoice · EventFlow" },
    { property: "og:description", content: "GST invoice details, client copy and outstanding balance." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: InvoicePage,
});

type Header = { title: string; client_id: string; event_id: string; issue_date: string; due_date: string; place_of_supply: string; discount_amount: number; terms: string; notes: string };
type InvoiceItem = { id: string; description: string; sac_code: string | null; quantity: number; unit_price: number; unit_cost: number; discount_percent: number; gst_rate: number };

function InvoicePage() {
  const { invoiceId } = Route.useParams();
  const { orgId, can } = useOrg();
  const query = useQuery({
    queryKey: ["invoice", orgId, invoiceId],
    queryFn: async () => {
      const [invoice, items, settings, payments] = await Promise.all([
        supabase.from("invoices").select("*").eq("id", invoiceId).eq("organization_id", orgId).maybeSingle(),
        supabase.from("invoice_items").select("*").eq("invoice_id", invoiceId).order("sort_order"),
        supabase.from("organization_settings").select("state_code, invoice_prefix").eq("organization_id", orgId).maybeSingle(),
        supabase.from("payments").select("id, payment_number, payment_date, amount, method, reference").eq("invoice_id", invoiceId).order("payment_date", { ascending: false }),
      ]);
      if (invoice.error) throw invoice.error;
      if (items.error) throw items.error;
      if (settings.error) throw settings.error;
      if (payments.error) throw payments.error;
      if (!invoice.data) throw new Error("This invoice doesn't exist or you don't have access to it.");
      return { invoice: invoice.data, items: items.data ?? [], settings: settings.data, payments: payments.data ?? [] };
    },
    enabled: can("finance", "view"),
  });
  if (!can("finance", "view")) return <ErrorNote error={new Error("Your role does not have access to invoices.")} />;
  if (query.isError) return <ErrorNote error={query.error} />;
  if (query.isPending) return <Skeleton className="h-96" />;
  return <InvoiceEditor key={query.data.invoice.updated_at} invoice={query.data.invoice} items={query.data.items} orgState={query.data.settings?.state_code ?? null} prefix={query.data.settings?.invoice_prefix ?? "INV"} payments={query.data.payments} />;
}

function InvoiceEditor({ invoice, items, orgState, prefix, payments }: { invoice: Invoice; items: InvoiceItem[]; orgState: string | null; prefix: string; payments: { id: string; payment_number: number; payment_date: string; amount: number; method: string; reference: string | null }[] }) {
  const { orgId, userId, can, currency } = useOrg();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const today = useToday();
  const [confirm, setConfirm] = useState<"issue" | "cancel" | "delete" | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const editable = can("finance", "edit") && invoice.status === "draft";
  const [header, setHeader] = useState<Header>({ title: invoice.title, client_id: invoice.client_id ?? "", event_id: invoice.event_id ?? "", issue_date: invoice.issue_date, due_date: invoice.due_date ?? "", place_of_supply: invoice.place_of_supply ?? orgState ?? "", discount_amount: invoice.discount_amount, terms: invoice.terms ?? "", notes: invoice.notes ?? "" });
  const [lines, setLines] = useState<EditLine[]>(() => items.map((item) => ({ key: item.id, description: item.description, sac_code: item.sac_code ?? "", quantity: item.quantity, unit_price: item.unit_price, unit_cost: item.unit_cost, discount_percent: item.discount_percent, gst_rate: item.gst_rate, is_optional: false })));
  const intra = !header.place_of_supply || !orgState || header.place_of_supply === orgState;
  const totals = quoteTotals(lines, { discount: header.discount_amount, intraState: intra, advancePercent: 0 });
  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const displayStatus = invoiceDisplayStatus(invoice.status, invoice.total, paid, invoice.due_date, today);
  const invoiceCode = `${prefix}-${String(invoice.invoice_number).padStart(4, "0")}`;
  const set = (patch: Partial<Header>) => setHeader((current) => ({ ...current, ...patch }));
  const clients = useQuery({ queryKey: ["clients", orgId, "options"], queryFn: async () => (await supabase.from("clients").select("id, full_name").eq("organization_id", orgId).order("full_name")).data ?? [], enabled: editable });
  const events = useQuery({ queryKey: ["events", orgId, "options"], queryFn: async () => (await supabase.from("events").select("id, name").eq("organization_id", orgId).order("start_date", { ascending: false })).data ?? [], enabled: editable });
  const catalogue = useQuery({ queryKey: ["catalogue", orgId, "quote-options"], queryFn: () => fetchCatalogue(orgId, true), enabled: editable && can("catalogue", "view") });
  const addCatalogueLines = (added: CatalogQuoteLine[]) => setLines((current) => [...current, ...added.map((line) => ({ ...line, is_optional: false, key: crypto.randomUUID() }))]);
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["invoice", orgId, invoice.id] });
    await qc.invalidateQueries({ queryKey: ["invoices", orgId] });
  };
  const persist = async () => {
    if (!header.title.trim()) throw new Error("Give the invoice a title.");
    const invoiceItems = lines.filter((line) => line.description.trim()).map(({ key: _key, is_optional: _optional, ...line }) => line);
    const { error } = await supabase.rpc("save_invoice", { _id: invoice.id, _header: header, _items: invoiceItems });
    if (error) throw error;
  };
  const save = useMutation({
    mutationFn: persist,
    onSuccess: async () => { await refresh(); toast.success("Invoice saved"); },
    onError: (error) => toast.error(error.message),
  });
  const action = useMutation({
    mutationFn: async (kind: "issue" | "cancel" | "delete") => {
      if (kind === "issue") {
        if (!header.client_id || !header.event_id || !header.due_date || totals.total <= 0 || !lines.some((line) => line.description.trim())) throw new Error("Client, event, due date and billable line items are required before issue.");
        await persist();
        const { error } = await supabase.from("invoices").update({ status: "issued" }).eq("id", invoice.id);
        if (error) throw error;
      } else if (kind === "cancel") {
        const { error } = await supabase.from("invoices").update({ status: "cancelled" }).eq("id", invoice.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("invoices").delete().eq("id", invoice.id);
        if (error) throw error;
      }
      if (kind !== "delete") await logActivity(orgId, userId, "event", invoice.event_id, `invoice_${kind}d`, `Invoice ${invoiceCode} ${kind === "issue" ? "issued" : "cancelled"}`);
      return kind;
    },
    onSuccess: async (kind) => {
      setConfirm(null);
      if (kind === "delete") {
        await qc.invalidateQueries({ queryKey: ["invoices", orgId] });
        toast.success("Draft invoice deleted");
        await navigate({ to: "/app/invoices", search: {} });
      } else { await refresh(); toast.success(kind === "issue" ? "Invoice issued and locked" : "Invoice cancelled"); }
    },
    onError: (error) => toast.error(error.message),
  });
  const busy = save.isPending || action.isPending;
  return <>
    <Link to="/app/invoices" search={{}} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Invoices</Link>
    <div className="mb-6 grid gap-4 lg:flex lg:items-start lg:justify-between">
      <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h1 className="truncate text-2xl font-semibold">{invoice.title}</h1><Pill tone={invoiceTone(displayStatus)}>{INVOICE_STATUSES.find((status) => status.value === displayStatus)?.label}</Pill></div><p className="mt-1 text-sm text-muted-foreground">{invoiceCode}{invoice.quotation_id ? " · created from an accepted quotation" : ""}</p></div>
      <div className="flex flex-wrap gap-2">
        {editable && <Button size="sm" onClick={() => save.mutate()} disabled={busy}><Save className="size-4" /> Save</Button>}
        {editable && <Button size="sm" variant="outline" onClick={() => setConfirm("issue")} disabled={busy}><FileCheck2 className="size-4" /> Issue invoice</Button>}
        {invoice.status === "issued" && invoice.event_id && can("finance", "create") && <Button size="sm" onClick={() => setPaymentOpen(true)}><Plus className="size-4" /> Record payment</Button>}
        {invoice.status !== "cancelled" && <Button size="sm" variant="outline" asChild><Link to="/print/invoice/$invoiceId" params={{ invoiceId: invoice.id }} target="_blank" rel="noreferrer"><Printer className="size-4" /> Client PDF</Link></Button>}
        {can("finance", "edit") && (invoice.status === "draft" || invoice.status === "issued") && <Button size="sm" variant="outline" onClick={() => setConfirm("cancel")}><X className="size-4" /> Cancel</Button>}
        {can("finance", "delete") && invoice.status === "draft" && <Button size="icon" variant="ghost" aria-label="Delete invoice" onClick={() => setConfirm("delete")}><Trash2 className="size-4" /></Button>}
      </div>
    </div>
    {invoice.status === "draft" && <p className="mb-4 text-xs text-muted-foreground">Save your changes before opening the client copy. Issuing locks the invoice; it does not email or send it.</p>}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 gap-4">
        <Card title="Details"><div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Title" className="sm:col-span-2"><Input aria-label="Title" value={header.title} disabled={!editable} onChange={(event) => set({ title: event.target.value })} /></FormField>
          <FormField label="Client"><NativeSelect aria-label="Client" value={header.client_id} disabled={!editable} placeholder="Choose a client" options={(clients.data ?? []).map((client) => ({ value: client.id, label: client.full_name }))} onChange={(event) => set({ client_id: event.target.value })} /></FormField>
          <FormField label="Event"><NativeSelect aria-label="Event" value={header.event_id} disabled={!editable} placeholder="Choose an event" options={(events.data ?? []).map((event) => ({ value: event.id, label: event.name }))} onChange={(event) => set({ event_id: event.target.value })} /></FormField>
          <FormField label="Issue date"><Input type="date" value={header.issue_date} disabled={!editable} onChange={(event) => set({ issue_date: event.target.value })} /></FormField>
          <FormField label="Payment due date"><Input aria-label="Payment due date" type="date" value={header.due_date} disabled={!editable} onChange={(event) => set({ due_date: event.target.value })} /></FormField>
          <FormField label="Place of supply"><NativeSelect aria-label="Place of supply" value={header.place_of_supply} disabled={!editable} placeholder="Same as business" options={GST_STATES} onChange={(event) => set({ place_of_supply: event.target.value })} /></FormField>
          <FormField label="Whole-invoice discount (₹)"><Input type="number" min={0} value={header.discount_amount} disabled={!editable} onChange={(event) => set({ discount_amount: Math.max(0, Number(event.target.value) || 0) })} /></FormField>
        </div></Card>
        <Card title="Billable line items"><LinesEditor lines={lines} onChange={setLines} currency={currency} readOnly={!editable} allowOptional={false} catalogue={catalogue.data} onAddCatalogue={addCatalogueLines} onAdd={() => setLines((current) => [...current, blankLine(crypto.randomUUID())])} /></Card>
        <Card title="Terms & notes"><div className="grid gap-4"><FormField label="Terms and conditions"><Textarea rows={4} value={header.terms} disabled={!editable} onChange={(event) => set({ terms: event.target.value })} /></FormField><FormField label="Note to client"><Textarea rows={2} value={header.notes} disabled={!editable} onChange={(event) => set({ notes: event.target.value })} /></FormField></div></Card>
      </div>
      <div className="grid gap-4 lg:sticky lg:top-20 lg:self-start">
        <Card title="Invoice summary"><TotalsPanel t={totals} currency={currency} showInternal intra={intra} advancePercent={0} />{!editable && Math.abs(totals.total - invoice.total) > 0.01 && <p className="mt-3 text-xs text-warning">Saved total: {formatMoney(invoice.total, currency)}</p>}<dl className="mt-4 grid gap-2 border-t pt-4 text-sm"><div className="flex justify-between"><dt>Received</dt><dd>{formatMoney(paid, currency)}</dd></div><div className="flex justify-between font-semibold"><dt>Outstanding</dt><dd>{formatMoney(Math.max(0, invoice.total - paid), currency)}</dd></div></dl></Card>
        {payments.length > 0 && <Card title="Linked receipts"><ul className="-my-2 divide-y">{payments.map((payment) => <li key={payment.id} className="py-2 text-sm"><p className="font-medium">{code("P", payment.payment_number)} · {formatMoney(payment.amount, currency)}</p><p className="text-xs text-muted-foreground">{formatDate(payment.payment_date)}{payment.reference ? ` · ${payment.reference}` : ""}</p></li>)}</ul></Card>}
      </div>
    </div>
    <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}><DialogContent><DialogHeader><DialogTitle>Record payment for {invoiceCode}</DialogTitle><DialogDescription>The receipt will be linked to this invoice and its event.</DialogDescription></DialogHeader>{paymentOpen && invoice.event_id && <PaymentForm payment={null} fixedEventId={invoice.event_id} fixedInvoiceId={invoice.id} onDone={() => setPaymentOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm === "issue" ? "Issue and lock this invoice?" : confirm === "cancel" ? "Cancel this invoice?" : "Delete this draft invoice?"}</AlertDialogTitle><AlertDialogDescription>{confirm === "issue" ? "The saved client, lines, taxes and total will be locked. This does not send the invoice to the client." : confirm === "cancel" ? "The invoice will remain as a cancelled financial record. You must unlink any receipts first." : "This draft and its line items will be permanently removed."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Back</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={() => confirm && action.mutate(confirm)}>Confirm</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
