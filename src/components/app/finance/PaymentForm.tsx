import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { logActivity, useOrg } from "@/lib/org";
import { formatMoney } from "@/lib/format";
import { useToday } from "@/lib/use-today";
import { PAYMENT_METHODS, type Payment } from "@/lib/payments";

export function PaymentForm({ payment, fixedEventId, fixedInvoiceId, onDone }: { payment: Payment | null; fixedEventId?: string; fixedInvoiceId?: string; onDone: () => void }) {
  const { orgId, userId, currency } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const [eventId, setEventId] = useState(payment?.event_id ?? fixedEventId ?? "");
  const [milestoneId, setMilestoneId] = useState(payment?.milestone_id ?? "");
  const [invoiceId, setInvoiceId] = useState(payment?.invoice_id ?? fixedInvoiceId ?? "");
  const events = useQuery({
    queryKey: ["events", orgId, "payment-options"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("id, name, event_number").eq("organization_id", orgId).order("start_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !fixedEventId,
  });
  const milestones = useQuery({
    queryKey: ["payment-milestones", orgId, eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_milestones").select("id, title, due_date, amount").eq("event_id", eventId).order("due_date");
      if (error) throw error;
      return data ?? [];
    },
    enabled: Boolean(eventId),
  });
  const invoices = useQuery({
    queryKey: ["invoices", orgId, "payment-options", eventId],
    queryFn: async () => {
      const { data, error } = await supabase.from("invoices").select("id, invoice_number, title, total").eq("event_id", eventId).eq("status", "issued").order("invoice_number", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: Boolean(eventId),
  });
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const amount = num(fd, "amount") ?? 0;
      const payment_date = fdText(fd, "payment_date");
      if (!eventId) throw new Error("Choose the event this payment belongs to.");
      if (amount <= 0) throw new Error("Amount must be greater than zero.");
      if (!payment_date) throw new Error("Choose the date money was received.");
      const values = {
        event_id: eventId,
        milestone_id: milestoneId || null,
        invoice_id: invoiceId || null,
        payment_date,
        amount,
        method: fdText(fd, "method") || "other",
        reference: str(fd, "reference"),
        notes: str(fd, "notes"),
      };
      const result = payment
        ? await supabase.from("payments").update(values).eq("id", payment.id)
        : await supabase.from("payments").insert({ ...values, organization_id: orgId, payment_number: 0, recorded_by: userId });
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, payment ? "payment_updated" : "payment_recorded", `${payment ? "Updated" : "Recorded"} payment of ${formatMoney(amount, currency)}`);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["payments", orgId] });
      await qc.invalidateQueries({ queryKey: ["activity", orgId] });
      await qc.invalidateQueries({ queryKey: ["invoice"] });
      await qc.invalidateQueries({ queryKey: ["invoices", orgId] });
      toast.success(payment ? "Payment updated" : "Payment recorded");
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });

  return (
    <form className="grid gap-4" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
      <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">Record a real payment received outside EventFlow. No money is collected here.</p>
      {!fixedEventId && <FormField label="Event"><NativeSelect aria-label="Payment event" value={eventId} placeholder="Choose an event" options={(events.data ?? []).map((event) => ({ value: event.id, label: event.name }))} onChange={(event) => { setEventId(event.target.value); setMilestoneId(""); setInvoiceId(""); }} /></FormField>}
      <div className="grid grid-cols-2 gap-3"><FormField label="Amount received"><Input name="amount" type="number" min={0.01} step="0.01" defaultValue={payment?.amount ?? 0} autoFocus /></FormField><FormField label="Date received"><Input name="payment_date" type="date" defaultValue={payment?.payment_date ?? today} /></FormField></div>
      <div className="grid grid-cols-2 gap-3"><FormField label="Method"><NativeSelect name="method" defaultValue={payment?.method ?? "bank_transfer"} options={PAYMENT_METHODS} /></FormField><FormField label="Apply to milestone"><NativeSelect name="milestone_id" value={milestoneId} placeholder="Not linked" options={(milestones.data ?? []).map((milestone) => ({ value: milestone.id, label: milestone.title }))} onChange={(event) => setMilestoneId(event.target.value)} /></FormField></div>
      <FormField label="Apply to invoice"><NativeSelect name="invoice_id" value={invoiceId} disabled={Boolean(fixedInvoiceId)} placeholder="Not linked" options={(invoices.data ?? []).map((invoice) => ({ value: invoice.id, label: `INV-${String(invoice.invoice_number).padStart(4, "0")} · ${invoice.title}` }))} onChange={(event) => setInvoiceId(event.target.value)} /></FormField>
      <FormField label="Transaction / cheque reference"><Input name="reference" defaultValue={payment?.reference ?? ""} placeholder="Optional" /></FormField>
      <FormField label="Notes"><Textarea name="notes" rows={2} defaultValue={payment?.notes ?? ""} /></FormField>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : payment ? "Save payment" : "Record payment"}</Button></div>
    </form>
  );
}
