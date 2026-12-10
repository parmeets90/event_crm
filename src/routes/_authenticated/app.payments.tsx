import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CreditCard, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, EmptyState, ErrorNote, PageHeader, Pill, type Tone } from "@/components/app/ui";
import { PaymentForm } from "@/components/app/finance/PaymentForm";
import { useOrg } from "@/lib/org";
import { code, formatDate, formatMoney } from "@/lib/format";
import { useToday } from "@/lib/use-today";
import { milestoneStatus, paidForMilestone, scheduleTotals, PAYMENT_METHODS, type MilestoneStatus, type Payment } from "@/lib/payments";

export const Route = createFileRoute("/_authenticated/app/payments")({
  head: () => ({ meta: [
    { title: "Payments · EventFlow" },
    { name: "description", content: "Track event payment milestones and manually record money received." },
    { property: "og:title", content: "Payments · EventFlow" },
    { property: "og:description", content: "Event due dates, outstanding balances and payment records." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PaymentsPage,
});

const STATUS_LABEL: Record<MilestoneStatus, string> = { paid: "Paid", partial: "Part paid", overdue: "Overdue", due: "Due" };
const statusTone = (status: MilestoneStatus): Tone => status === "paid" ? "success" : status === "overdue" ? "danger" : status === "partial" ? "warning" : "neutral";

function PaymentsPage() {
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState<Payment | null>(null);
  const allowed = can("finance", "view");
  const payments = useQuery({
    queryKey: ["payments", orgId, "all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payments").select("*, event:events(name, event_number), milestone:payment_milestones(title), invoice:invoices(invoice_number, title)").eq("organization_id", orgId).order("payment_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const milestones = useQuery({
    queryKey: ["payment-milestones", orgId, "all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("payment_milestones").select("*, event:events(name, event_number)").eq("organization_id", orgId).order("due_date");
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("payments").delete().eq("id", id); if (error) throw error; },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["payments", orgId] }); toast.success("Payment record removed"); },
    onError: (error) => toast.error(error.message),
  });
  if (!allowed) return <Card title="Payments"><p className="text-sm text-muted-foreground">Your role does not have access to finance records.</p></Card>;
  const records = payments.data ?? [];
  const schedule = milestones.data ?? [];
  const totals = scheduleTotals(schedule, records, today);
  const attention = schedule.filter((milestone) => milestoneStatus(milestone.amount, paidForMilestone(records, milestone.id), milestone.due_date, today) !== "paid").slice(0, 8);

  return (
    <>
      <PageHeader title="Payments" subtitle="Due dates and manual records of money received outside EventFlow." actions={can("finance", "create") ? <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Record payment</Button> : undefined} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4"><Summary label="Scheduled" value={totals.scheduled} /><Summary label="Received" value={totals.received} /><Summary label="Outstanding" value={totals.outstanding} /><Summary label="Overdue" value={totals.overdue} warn={totals.overdue > 0} /></div>
      {(payments.isError || milestones.isError) && <div className="mb-4"><ErrorNote error={payments.error ?? milestones.error} /></div>}
      <div className="grid gap-4">
        <Card title="Milestones needing attention">
          {milestones.isPending ? <Skeleton className="h-24" /> : attention.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">No unpaid milestones. Add due dates from an event’s Payments tab.</p> : <ul className="-my-3 divide-y">{attention.map((milestone) => {
            const paid = paidForMilestone(records, milestone.id);
            const status = milestoneStatus(milestone.amount, paid, milestone.due_date, today);
            return <li key={milestone.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_180px_150px_auto] sm:items-center"><div><Link to="/app/events/$eventId" params={{ eventId: milestone.event_id }} className="text-sm font-medium hover:underline">{milestone.title}</Link><p className="text-xs text-muted-foreground">{milestone.event?.name ?? "Event"} · due {formatDate(milestone.due_date)}</p></div><p className="text-sm">{formatMoney(paid, currency)} of {formatMoney(milestone.amount, currency)}</p><p className="text-xs text-muted-foreground">{formatMoney(Math.max(0, milestone.amount - paid), currency)} remaining</p><Pill tone={statusTone(status)} className="justify-self-start">{STATUS_LABEL[status]}</Pill></li>;
          })}</ul>}
        </Card>
        <Card title="Payment records">
          {payments.isPending ? <Skeleton className="h-40" /> : records.length === 0 ? <EmptyState icon={CreditCard} title="No payments recorded" body="Record a real bank transfer, UPI payment, cheque, cash or card receipt." action={can("finance", "create") ? <Button onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Record payment</Button> : undefined} /> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="pb-2 font-medium">Receipt</th><th className="pb-2 font-medium">Date</th><th className="pb-2 font-medium">Event / milestone</th><th className="pb-2 font-medium">Method</th><th className="pb-2 text-right font-medium">Amount</th><th /></tr></thead><tbody className="divide-y">{records.map((payment) => <tr key={payment.id}><td className="py-3 font-medium">{code("P", payment.payment_number)}<span className="block text-xs font-normal text-muted-foreground">{payment.reference ?? "—"}</span></td><td>{formatDate(payment.payment_date)}</td><td>{payment.event ? <Link to="/app/events/$eventId" params={{ eventId: payment.event_id }} className="hover:underline">{payment.event.name}</Link> : "Event"}<span className="block text-xs text-muted-foreground">{payment.milestone?.title ?? "Not linked to a milestone"}{payment.invoice ? ` · INV-${String(payment.invoice.invoice_number).padStart(4, "0")}` : ""}</span></td><td>{PAYMENT_METHODS.find((method) => method.value === payment.method)?.label ?? payment.method}</td><td className="text-right font-medium">{formatMoney(payment.amount, currency)}</td><td className="text-right"><div className="flex justify-end">{can("finance", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit payment ${payment.payment_number}`} onClick={() => { setEditing(payment); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("finance", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete payment ${payment.payment_number}`} onClick={() => setDeleting(payment)}><Trash2 className="size-4" /></Button>}</div></td></tr>)}</tbody></table></div>}
        </Card>
      </div>
      <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>{editing ? "Edit payment" : "Record payment"}</DialogTitle><DialogDescription>Choose the event and optionally apply this receipt to one of its due milestones.</DialogDescription></DialogHeader>{open && <PaymentForm key={editing?.id ?? "new"} payment={editing} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
      <AlertDialog open={deleting !== null} onOpenChange={(isOpen) => !isOpen && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting ? code("P", deleting.payment_number) : "payment"}?</AlertDialogTitle><AlertDialogDescription>This manual payment record will be permanently removed. Milestone paid amounts will update automatically.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </>
  );
}

function Summary({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  const { currency } = useOrg();
  return <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 font-display text-lg font-semibold ${warn ? "text-destructive" : ""}`}>{formatMoney(value, currency)}</p></div>;
}
