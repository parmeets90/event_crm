import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Plus, Receipt } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useOrg } from "@/lib/org";
import { formatDate, formatMoney } from "@/lib/format";
import { useToday } from "@/lib/use-today";
import { INVOICE_STATUSES, invoiceDisplayStatus, invoiceTone, paidForInvoice } from "@/lib/invoices";

export const Route = createFileRoute("/_authenticated/app/invoices/")({
  validateSearch: z.object({ status: z.string().optional() }),
  head: () => ({ meta: [
    { title: "Invoices · EventFlow" },
    { name: "description", content: "Create GST invoices and track real receipts and outstanding balances." },
    { property: "og:title", content: "Invoices · EventFlow" },
    { property: "og:description", content: "GST invoices, payment allocation and client balances." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: InvoicesPage,
});

function InvoicesPage() {
  const { orgId, userId, can, currency } = useOrg();
  const search = Route.useSearch();
  const nav = Route.useNavigate();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = useToday();
  const allowed = can("finance", "view");
  const invoices = useQuery({
    queryKey: ["invoices", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("invoices").select("id, invoice_number, title, status, total, issue_date, due_date, client:clients(full_name), event:events(name)").eq("organization_id", orgId).order("invoice_number", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const payments = useQuery({
    queryKey: ["payments", orgId, "invoice-balances"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("invoice_id, amount").eq("organization_id", orgId).not("invoice_id", "is", null);
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const settings = useQuery({
    queryKey: ["org-settings", orgId, "invoice-prefix"],
    queryFn: async () => {
      const { data, error } = await supabase.from("organization_settings").select("invoice_prefix").eq("organization_id", orgId).maybeSingle();
      if (error) throw error;
      return data?.invoice_prefix ?? "INV";
    },
    enabled: allowed,
  });
  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("invoices").insert({ organization_id: orgId, created_by: userId, title: "New invoice", invoice_number: 0 }).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["invoices", orgId] });
      await navigate({ to: "/app/invoices/$invoiceId", params: { invoiceId: id } });
    },
    onError: (error) => toast.error(error.message),
  });
  if (!allowed) return <EmptyState icon={Receipt} title="Invoices are not available for your role" body="Ask a workspace administrator for finance access." />;
  const records = payments.data ?? [];
  const rows = (invoices.data ?? []).map((invoice) => {
    const paid = paidForInvoice(records, invoice.id);
    return { ...invoice, paid, displayStatus: invoiceDisplayStatus(invoice.status, invoice.total, paid, invoice.due_date, today) };
  }).filter((invoice) => !search.status || invoice.displayStatus === search.status);
  const active = (invoices.data ?? []).filter((invoice) => invoice.status !== "cancelled");
  const billed = active.reduce((sum, invoice) => sum + invoice.total, 0);
  const received = records.filter((payment) => payment.invoice_id && active.some((invoice) => invoice.id === payment.invoice_id)).reduce((sum, payment) => sum + payment.amount, 0);
  const outstanding = active.reduce((sum, invoice) => sum + Math.max(0, invoice.total - paidForInvoice(records, invoice.id)), 0);
  return <>
    <PageHeader title="Invoices" subtitle="GST-ready client invoices with balances based on manually recorded receipts." actions={can("finance", "create") && <Button onClick={() => create.mutate()} disabled={create.isPending}><Plus className="size-4" /> New invoice</Button>} />
    <div className="mb-4 grid grid-cols-3 gap-3"><Summary label="Invoiced" value={billed} /><Summary label="Received" value={received} /><Summary label="Outstanding" value={outstanding} /></div>
    <div className="mb-4 w-48"><NativeSelect aria-label="Invoice status" value={search.status ?? ""} placeholder="All statuses" options={INVOICE_STATUSES} onChange={(event) => void nav({ search: event.target.value ? { status: event.target.value } : {} })} /></div>
    {(invoices.isError || payments.isError) && <ErrorNote error={invoices.error ?? payments.error} />}
    {invoices.isPending || payments.isPending ? <Skeleton className="h-64" /> : rows.length === 0 ? <EmptyState icon={Receipt} title="No invoices found" body="Create a new invoice or convert an accepted quotation into a draft invoice." /> : <div className="overflow-hidden rounded-xl border bg-card"><Table>
      <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Title</TableHead><TableHead className="hidden md:table-cell">Client / event</TableHead><TableHead className="hidden lg:table-cell">Due</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Balance</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
      <TableBody>{rows.map((invoice) => <TableRow key={invoice.id}>
        <TableCell className="whitespace-nowrap text-muted-foreground">{settings.data ?? "INV"}-{String(invoice.invoice_number).padStart(4, "0")}</TableCell>
        <TableCell className="max-w-56 truncate font-medium"><Link to="/app/invoices/$invoiceId" params={{ invoiceId: invoice.id }} className="hover:underline">{invoice.title}</Link></TableCell>
        <TableCell className="hidden max-w-48 truncate md:table-cell">{invoice.client?.full_name ?? "—"}<span className="block truncate text-xs text-muted-foreground">{invoice.event?.name ?? "No event"}</span></TableCell>
        <TableCell className="hidden lg:table-cell">{formatDate(invoice.due_date)}</TableCell>
        <TableCell><Pill tone={invoiceTone(invoice.displayStatus)}>{INVOICE_STATUSES.find((status) => status.value === invoice.displayStatus)?.label}</Pill></TableCell>
        <TableCell className="text-right tabular-nums">{formatMoney(Math.max(0, invoice.total - invoice.paid), currency)}</TableCell>
        <TableCell className="text-right tabular-nums">{formatMoney(invoice.total, currency)}</TableCell>
      </TableRow>)}</TableBody>
    </Table></div>}
  </>;
}

function Summary({ label, value }: { label: string; value: number }) {
  const { currency } = useOrg();
  return <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-display text-lg font-semibold">{formatMoney(value, currency)}</p></div>;
}
