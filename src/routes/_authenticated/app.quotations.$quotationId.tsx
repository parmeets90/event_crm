import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Check, Copy, PartyPopper, Printer, Receipt, Save, Send, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, ErrorNote, Pill, quoteTone } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField } from "@/components/app/forms/FormField";
import { LinesEditor, blankLine, type EditLine } from "@/components/app/quote/LinesEditor";
import { TotalsPanel } from "@/components/app/quote/TotalsPanel";
import { logActivity, useOrg } from "@/lib/org";
import { GST_STATES, QUOTE_STATUSES, labelOf } from "@/lib/constants";
import { code, formatMoney } from "@/lib/format";
import { quoteTotals } from "@/lib/quote-math";
import { fetchCatalogue, type CatalogQuoteLine } from "@/lib/catalogue";

export const Route = createFileRoute("/_authenticated/app/quotations/$quotationId")({
  head: () => ({ meta: [
    { title: "Quotation · EventFlow" },
    { name: "description", content: "Edit GST quotation lines, totals, versions and client status." },
    { property: "og:title", content: "Quotation · EventFlow" },
    { property: "og:description", content: "GST-ready event quotations with internal costs and margins." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: QuotationPage,
});

type Header = { title: string; client_id: string; event_id: string; issue_date: string; valid_until: string; place_of_supply: string; discount_amount: number; advance_percent: number; terms: string; notes: string };

function QuotationPage() {
  const { quotationId } = Route.useParams();
  const { orgId } = useOrg();
  const q = useQuery({
    queryKey: ["quotation", quotationId],
    queryFn: async () => {
      const [qt, items, st] = await Promise.all([
        supabase.from("quotations").select("*").eq("id", quotationId).maybeSingle(),
        supabase.from("quotation_items").select("*").eq("quotation_id", quotationId).order("sort_order"),
        supabase.from("organization_settings").select("state_code").eq("organization_id", orgId).maybeSingle(),
      ]);
      if (qt.error) throw qt.error;
      if (items.error) throw items.error;
      if (!qt.data) throw new Error("This quotation doesn't exist or you don't have access to it.");
      return { quote: qt.data, items: items.data ?? [], orgState: st.data?.state_code ?? null };
    },
  });
  if (q.isError) return <ErrorNote error={q.error} />;
  if (q.isPending) return <Skeleton className="h-96" />;
  return <Editor key={q.data.quote.updated_at} data={q.data} />;
}

type Data = { quote: { id: string; quotation_number: number; version: number; title: string; status: string; client_id: string | null; lead_id: string | null; event_id: string | null; issue_date: string; valid_until: string | null; place_of_supply: string | null; discount_amount: number; advance_percent: number; terms: string | null; notes: string | null; total: number }; items: { id: string; description: string; sac_code: string | null; quantity: number; unit_price: number; unit_cost: number; discount_percent: number; gst_rate: number; is_optional: boolean }[]; orgState: string | null };

function Editor({ data }: { data: Data }) {
  const { orgId, userId, can, currency } = useOrg();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const qt = data.quote;
  const editable = can("quotations", "edit") && (qt.status === "draft" || qt.status === "sent");
  const [h, setH] = useState<Header>({ title: qt.title, client_id: qt.client_id ?? "", event_id: qt.event_id ?? "", issue_date: qt.issue_date, valid_until: qt.valid_until ?? "", place_of_supply: qt.place_of_supply ?? data.orgState ?? "", discount_amount: qt.discount_amount, advance_percent: qt.advance_percent, terms: qt.terms ?? "", notes: qt.notes ?? "" });
  const [lines, setLines] = useState<EditLine[]>(() => data.items.map((i) => ({ key: i.id, description: i.description, sac_code: i.sac_code ?? "", quantity: i.quantity, unit_price: i.unit_price, unit_cost: i.unit_cost, discount_percent: i.discount_percent, gst_rate: i.gst_rate, is_optional: i.is_optional })));
  const [deleting, setDeleting] = useState(false);
  const intra = !h.place_of_supply || !data.orgState || h.place_of_supply === data.orgState;
  const totals = quoteTotals(lines, { discount: h.discount_amount, intraState: intra, advancePercent: h.advance_percent });
  const set = (p: Partial<Header>) => setH((x) => ({ ...x, ...p }));

  const clients = useQuery({ queryKey: ["clients", orgId, "options"], queryFn: async () => (await supabase.from("clients").select("id, full_name").eq("organization_id", orgId).order("full_name")).data ?? [] });
  const events = useQuery({ queryKey: ["events", orgId, "options"], queryFn: async () => (await supabase.from("events").select("id, name").eq("organization_id", orgId).order("start_date", { ascending: false })).data ?? [] });
  const catalogue = useQuery({ queryKey: ["catalogue", orgId, "quote-options"], queryFn: () => fetchCatalogue(orgId, true), enabled: editable && can("catalogue", "view") });
  const addCatalogueLines = (added: CatalogQuoteLine[]) => setLines((current) => [...current, ...added.map((line) => ({ ...line, key: crypto.randomUUID() }))]);

  const refresh = async () => { await qc.invalidateQueries({ queryKey: ["quotation", qt.id] }); await qc.invalidateQueries({ queryKey: ["quotations", orgId] }); };
  const save = useMutation({
    mutationFn: async () => {
      if (!h.title.trim()) throw new Error("Give the quotation a title.");
      const items = lines.filter((l) => l.description.trim()).map(({ key: _k, ...rest }) => rest);
      const { error } = await supabase.rpc("save_quotation", { _id: qt.id, _header: h, _items: items });
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); toast.success("Quotation saved"); },
    onError: (e) => toast.error(e.message),
  });
  const setStatus = useMutation({
    mutationFn: async (status: "sent" | "accepted" | "rejected") => {
      if (editable) await save.mutateAsync();
      const { error } = await supabase.from("quotations").update({ status, responded_at: status === "sent" ? null : new Date().toISOString() }).eq("id", qt.id);
      if (error) throw error;
      if (qt.lead_id || qt.event_id) await logActivity(orgId, userId, qt.event_id ? "event" : "lead", qt.event_id ?? qt.lead_id, "quotation", `Quotation ${code("Q", qt.quotation_number)} v${qt.version} marked ${status}`);
    },
    onSuccess: async () => { await refresh(); toast.success("Status updated"); },
    onError: (e) => toast.error(e.message),
  });
  const version = useMutation({
    mutationFn: async () => { const { data: id, error } = await supabase.rpc("new_quotation_version", { _id: qt.id }); if (error) throw error; return id; },
    onSuccess: async (id) => { await refresh(); toast.success("New version created"); void navigate({ to: "/app/quotations/$quotationId", params: { quotationId: id } }); },
    onError: (e) => toast.error(e.message),
  });
  const linkedInvoice = useQuery({
    queryKey: ["invoice", orgId, "quotation", qt.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("invoices").select("id").eq("quotation_id", qt.id).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: qt.status === "accepted" && can("finance", "view"),
  });
  const toInvoice = useMutation({
    mutationFn: async () => {
      const { data: id, error } = await supabase.rpc("invoice_from_quotation", { _quotation: qt.id });
      if (error) throw error;
      await logActivity(orgId, userId, "event", qt.event_id, "invoice_created", `Draft invoice created from quotation ${code("Q", qt.quotation_number)} v${qt.version}`);
      return id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["invoices", orgId] });
      toast.success("Draft invoice created");
      await navigate({ to: "/app/invoices/$invoiceId", params: { invoiceId: id } });
    },
    onError: (error) => toast.error(error.message),
  });
  const toEvent = useMutation({
    mutationFn: async () => {
      const { data: ev, error } = await supabase.from("events").insert({ organization_id: orgId, created_by: userId, event_number: 0, name: qt.title, client_id: qt.client_id, lead_id: qt.lead_id, start_date: qt.valid_until ?? qt.issue_date, end_date: qt.valid_until ?? qt.issue_date, status: "confirmed", estimated_revenue: totals.taxable, estimated_expenses: totals.internalCost }).select("id").single();
      if (error) throw error;
      const up = await supabase.from("quotations").update({ event_id: ev.id }).eq("id", qt.id);
      if (up.error) throw up.error;
      await logActivity(orgId, userId, "event", ev.id, "created", `Event booked from quotation ${code("Q", qt.quotation_number)}`);
      return ev.id;
    },
    onSuccess: async (id) => { await refresh(); await qc.invalidateQueries({ queryKey: ["events", orgId] }); toast.success("Event created — set its real dates"); void navigate({ to: "/app/events/$eventId", params: { eventId: id } }); },
    onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("quotations").delete().eq("id", qt.id); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["quotations", orgId] }); toast.success("Quotation deleted"); void navigate({ to: "/app/quotations", search: {} }); },
    onError: (e) => toast.error(e.message),
  });
  const busy = save.isPending || setStatus.isPending;

  return (
    <>
      <Link to="/app/quotations" search={{}} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Quotations</Link>
      <div className="mb-6 grid gap-4 lg:flex lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h1 className="truncate text-2xl font-semibold">{qt.title}</h1><Pill tone={quoteTone(qt.status)}>{labelOf(QUOTE_STATUSES, qt.status)}</Pill></div>
          <p className="mt-1 text-sm text-muted-foreground">{code("Q", qt.quotation_number)} · version {qt.version}{qt.event_id ? " · linked to an event" : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editable && <Button size="sm" onClick={() => save.mutate()} disabled={busy}><Save className="size-4" /> {save.isPending ? "Saving…" : "Save"}</Button>}
          {editable && qt.status === "draft" && <Button size="sm" variant="outline" onClick={() => setStatus.mutate("sent")} disabled={busy}><Send className="size-4" /> Mark sent</Button>}
          {editable && <Button size="sm" variant="outline" onClick={() => setStatus.mutate("accepted")} disabled={busy}><Check className="size-4" /> Client accepted</Button>}
          {editable && <Button size="sm" variant="outline" onClick={() => setStatus.mutate("rejected")} disabled={busy}><X className="size-4" /> Client rejected</Button>}
          {qt.status === "accepted" && !qt.event_id && can("events", "create") && <Button size="sm" onClick={() => toEvent.mutate()} disabled={toEvent.isPending}><PartyPopper className="size-4" /> Book as event</Button>}
          {qt.status === "accepted" && linkedInvoice.data && <Button size="sm" variant="outline" asChild><Link to="/app/invoices/$invoiceId" params={{ invoiceId: linkedInvoice.data.id }}><Receipt className="size-4" /> Open invoice</Link></Button>}
          {qt.status === "accepted" && !linkedInvoice.data && can("finance", "create") && <Button size="sm" variant="outline" onClick={() => toInvoice.mutate()} disabled={toInvoice.isPending}><Receipt className="size-4" /> Create invoice</Button>}
          {qt.status !== "superseded" && can("quotations", "create") && <Button size="sm" variant="outline" onClick={() => version.mutate()} disabled={version.isPending}><Copy className="size-4" /> New version</Button>}
          <Button size="sm" variant="outline" asChild><Link to="/print/quotation/$quotationId" params={{ quotationId: qt.id }} target="_blank" rel="noreferrer"><Printer className="size-4" /> Client PDF</Link></Button>
          {can("quotations", "delete") && <Button size="icon" variant="ghost" aria-label="Delete quotation" onClick={() => setDeleting(true)}><Trash2 className="size-4" /></Button>}
        </div>
      </div>
      {editable && <p className="mb-4 text-xs text-muted-foreground">Unsaved changes stay on this screen until you press Save. The client PDF shows the last saved version.</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-4">
          <Card title="Details">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Title" className="sm:col-span-2"><Input aria-label="Title" value={h.title} disabled={!editable} onChange={(e) => set({ title: e.target.value })} /></FormField>
              <FormField label="Client"><NativeSelect aria-label="Client" value={h.client_id} disabled={!editable} placeholder="Not linked" options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.full_name }))} onChange={(e) => set({ client_id: e.target.value })} /></FormField>
              <FormField label="Event"><NativeSelect aria-label="Event" value={h.event_id} disabled={!editable} placeholder="Not linked" options={(events.data ?? []).map((c) => ({ value: c.id, label: c.name }))} onChange={(e) => set({ event_id: e.target.value })} /></FormField>
              <FormField label="Issue date"><Input type="date" value={h.issue_date} disabled={!editable} onChange={(e) => set({ issue_date: e.target.value })} /></FormField>
              <FormField label="Valid until"><Input type="date" value={h.valid_until} disabled={!editable} onChange={(e) => set({ valid_until: e.target.value })} /></FormField>
              <FormField label="Place of supply"><NativeSelect aria-label="Place of supply" value={h.place_of_supply} disabled={!editable} placeholder="Same as business" options={GST_STATES} onChange={(e) => set({ place_of_supply: e.target.value })} /></FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Discount (₹)"><Input type="number" min={0} aria-label="Document discount" value={h.discount_amount} disabled={!editable} onChange={(e) => set({ discount_amount: Math.max(0, Number(e.target.value) || 0) })} /></FormField>
                <FormField label="Advance %"><Input type="number" min={0} max={100} aria-label="Advance percent" value={h.advance_percent} disabled={!editable} onChange={(e) => set({ advance_percent: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })} /></FormField>
              </div>
            </div>
            {!data.orgState && <p className="mt-3 text-xs text-muted-foreground">Add your GSTIN in Business profile so the app can tell CGST/SGST from IGST. Until then GST is split as CGST + SGST.</p>}
          </Card>
          <Card title="Line items"><LinesEditor lines={lines} onChange={setLines} currency={currency} readOnly={!editable} catalogue={catalogue.data} onAddCatalogue={addCatalogueLines} onAdd={() => setLines((current) => [...current, blankLine(crypto.randomUUID())])} /></Card>
          <Card title="Terms & notes">
            <div className="grid gap-4">
              <FormField label="Terms and conditions"><Textarea rows={4} value={h.terms} disabled={!editable} placeholder="Payment schedule, cancellation policy, inclusions…" onChange={(e) => set({ terms: e.target.value })} /></FormField>
              <FormField label="Note to client"><Textarea rows={2} value={h.notes} disabled={!editable} onChange={(e) => set({ notes: e.target.value })} /></FormField>
            </div>
          </Card>
        </div>
        <div className="lg:sticky lg:top-20 lg:self-start">
          <Card title="Summary">
            <TotalsPanel t={totals} currency={currency} showInternal intra={intra} advancePercent={h.advance_percent} />
            {!editable && Math.abs(totals.total - qt.total) > 0.01 && <p className="mt-3 text-xs text-warning">Saved total: {formatMoney(qt.total, currency)}</p>}
          </Card>
        </div>
      </div>

      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete this quotation version?</AlertDialogTitle><AlertDialogDescription>This version and its line items will be permanently removed.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => del.mutate()}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
