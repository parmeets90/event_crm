import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, ErrorNote, Pill, type Tone } from "@/components/app/ui";
import { MilestoneForm } from "@/components/app/finance/MilestoneForm";
import { PaymentForm } from "@/components/app/finance/PaymentForm";
import { useOrg } from "@/lib/org";
import { code, formatDate, formatMoney } from "@/lib/format";
import { useToday } from "@/lib/use-today";
import { milestoneStatus, paidForMilestone, scheduleTotals, PAYMENT_METHODS, type MilestoneStatus, type Payment, type PaymentMilestone } from "@/lib/payments";

const STATUS_LABEL: Record<MilestoneStatus, string> = { paid: "Paid", partial: "Part paid", overdue: "Overdue", due: "Due" };
const statusTone = (status: MilestoneStatus): Tone => status === "paid" ? "success" : status === "overdue" ? "danger" : status === "partial" ? "warning" : "neutral";
type DeleteTarget = { kind: "milestone" | "payment"; id: string; name: string };

export function PaymentSchedule({ eventId }: { eventId: string }) {
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const [milestoneOpen, setMilestoneOpen] = useState(false);
  const [editingMilestone, setEditingMilestone] = useState<PaymentMilestone | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);
  const milestones = useQuery({ queryKey: ["payment-milestones", orgId, eventId], queryFn: async () => { const { data, error } = await supabase.from("payment_milestones").select("*").eq("event_id", eventId).order("due_date"); if (error) throw error; return data ?? []; } });
  const payments = useQuery({ queryKey: ["payments", orgId, eventId], queryFn: async () => { const { data, error } = await supabase.from("payments").select("*, invoice:invoices(invoice_number, title)").eq("event_id", eventId).order("payment_date", { ascending: false }); if (error) throw error; return data ?? []; } });
  const del = useMutation({
    mutationFn: async (target: DeleteTarget) => {
      const result = target.kind === "milestone" ? await supabase.from("payment_milestones").delete().eq("id", target.id) : await supabase.from("payments").delete().eq("id", target.id);
      if (result.error) throw result.error;
    },
    onSuccess: async () => {
      setDeleting(null);
      await qc.invalidateQueries({ queryKey: ["payment-milestones", orgId] });
      await qc.invalidateQueries({ queryKey: ["payments", orgId] });
      toast.success("Payment record removed");
    },
    onError: (error) => toast.error(error.message),
  });
  if (milestones.isError) return <ErrorNote error={milestones.error} />;
  if (payments.isError) return <ErrorNote error={payments.error} />;
  if (milestones.isPending || payments.isPending) return <Skeleton className="h-96" />;
  const schedule = milestones.data ?? [];
  const records = payments.data ?? [];
  const totals = scheduleTotals(schedule, records, today);

  return (
    <div className="grid gap-4">
      <p className="rounded-lg bg-muted/60 px-4 py-3 text-xs text-muted-foreground">Payments are manual records of money received elsewhere. EventFlow does not collect or transfer money.</p>
      <div className="grid grid-cols-3 gap-3"><Summary label="Scheduled" value={totals.scheduled} /><Summary label="Received" value={totals.received} /><Summary label="Outstanding" value={totals.outstanding} warn={totals.overdue > 0} /></div>
      <Card title="Payment milestones" action={<div className="flex gap-2">{can("finance", "create") && <Button size="sm" variant="outline" onClick={() => { setEditingMilestone(null); setMilestoneOpen(true); }}><Plus className="size-4" /> Add milestone</Button>}{can("finance", "create") && <Button size="sm" onClick={() => { setEditingPayment(null); setPaymentOpen(true); }}><Plus className="size-4" /> Record payment</Button>}</div>}>
        {schedule.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No due dates yet. Add an advance, interim payment or final balance.</p> : <ul className="-my-3 divide-y">{schedule.map((milestone) => {
          const paid = paidForMilestone(records, milestone.id);
          const status = milestoneStatus(milestone.amount, paid, milestone.due_date, today);
          return <li key={milestone.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_140px_140px_auto] sm:items-center"><div><p className="font-medium">{milestone.title}</p><p className="text-xs text-muted-foreground">Due {formatDate(milestone.due_date)}</p></div><p className="text-sm">{formatMoney(paid, currency)} <span className="text-muted-foreground">of {formatMoney(milestone.amount, currency)}</span></p><Pill tone={statusTone(status)} className="justify-self-start">{STATUS_LABEL[status]}</Pill><div className="flex gap-1">{can("finance", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit ${milestone.title}`} onClick={() => { setEditingMilestone(milestone); setMilestoneOpen(true); }}><Pencil className="size-4" /></Button>}{can("finance", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete ${milestone.title}`} onClick={() => setDeleting({ kind: "milestone", id: milestone.id, name: milestone.title })}><Trash2 className="size-4" /></Button>}</div></li>;
        })}</ul>}
      </Card>
      <Card title="Payment records">
        {records.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">No payments recorded for this event.</p> : <ul className="-my-3 divide-y">{records.map((payment) => <li key={payment.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-medium">{code("P", payment.payment_number)} · {formatMoney(payment.amount, currency)}</p><p className="text-xs text-muted-foreground">{formatDate(payment.payment_date)} · {PAYMENT_METHODS.find((method) => method.value === payment.method)?.label ?? payment.method}{payment.reference ? ` · ${payment.reference}` : ""}{payment.invoice ? ` · INV-${String(payment.invoice.invoice_number).padStart(4, "0")}` : ""}</p></div>{can("finance", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit payment ${payment.payment_number}`} onClick={() => { setEditingPayment(payment); setPaymentOpen(true); }}><Pencil className="size-4" /></Button>}{can("finance", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete payment ${payment.payment_number}`} onClick={() => setDeleting({ kind: "payment", id: payment.id, name: code("P", payment.payment_number) })}><Trash2 className="size-4" /></Button>}</li>)}</ul>}
      </Card>

      <Dialog open={milestoneOpen} onOpenChange={setMilestoneOpen}><DialogContent><DialogHeader><DialogTitle>{editingMilestone ? "Edit milestone" : "Add payment milestone"}</DialogTitle><DialogDescription>Set the amount and date the client is expected to pay.</DialogDescription></DialogHeader>{milestoneOpen && <MilestoneForm key={editingMilestone?.id ?? "new"} eventId={eventId} milestone={editingMilestone} onDone={() => setMilestoneOpen(false)} />}</DialogContent></Dialog>
      <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}><DialogContent><DialogHeader><DialogTitle>{editingPayment ? "Edit payment" : "Record payment"}</DialogTitle><DialogDescription>Link the receipt to a milestone to update its paid amount.</DialogDescription></DialogHeader>{paymentOpen && <PaymentForm key={editingPayment?.id ?? "new"} payment={editingPayment} fixedEventId={eventId} onDone={() => setPaymentOpen(false)} />}</DialogContent></Dialog>
      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>{deleting?.kind === "milestone" ? "The due date will be removed. Linked payment records remain, but become unlinked." : "This manual payment record will be permanently removed."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleting && del.mutate(deleting)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}

function Summary({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  const { currency } = useOrg();
  return <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 font-display text-lg font-semibold ${warn ? "text-destructive" : ""}`}>{formatMoney(value, currency)}</p></div>;
}
