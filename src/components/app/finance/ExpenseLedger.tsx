import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { ExpenseForm } from "@/components/app/finance/ExpenseForm";
import { useOrg } from "@/lib/org";
import { formatDate, formatMoney } from "@/lib/format";
import { EXPENSE_CATEGORIES, expenseTotals, type Expense } from "@/lib/expenses";

export function ExpenseLedger({ eventId, budget }: { eventId?: string; budget?: number }) {
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const allowed = can("finance", "view");
  const expenses = useQuery({
    queryKey: ["expenses", orgId, eventId ?? "all"],
    queryFn: async () => {
      let query = supabase.from("expenses").select("*, event:events(name)").eq("organization_id", orgId).order("expense_date", { ascending: false });
      if (eventId) query = query.eq("event_id", eventId);
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("expenses").delete().eq("id", id).eq("organization_id", orgId).select("id").single();
      if (error) throw error;
    },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["expenses", orgId] }); toast.success("Expense removed"); },
    onError: (error) => toast.error(error.message),
  });
  if (!allowed) return <p className="text-sm text-muted-foreground">Your role does not have access to expense records.</p>;
  const all = expenses.data ?? [];
  const totals = expenseTotals(all, budget);
  const records = all.filter((expense) => (status === "" || expense.is_paid === (status === "paid")) && `${expense.description} ${expense.supplier ?? ""} ${expense.event?.name ?? ""} ${expense.reference ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="grid gap-4">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <ExpenseSummary label="Recorded costs" amount={totals.total} loading={expenses.isPending} />
      <ExpenseSummary label="Paid" amount={totals.paid} loading={expenses.isPending} />
      <ExpenseSummary label="Unpaid" amount={totals.unpaid} loading={expenses.isPending} />
      {totals.remaining !== null && <ExpenseSummary label="Budget remaining" amount={totals.remaining} loading={expenses.isPending} />}
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <Input className="w-full sm:max-w-xs" aria-label="Search expenses" placeholder="Search expenses, suppliers or events" value={search} onChange={(event) => setSearch(event.target.value)} />
      <div className="w-36"><NativeSelect aria-label="Filter expense status" value={status} placeholder="All statuses" options={[{ value: "paid", label: "Paid" }, { value: "unpaid", label: "Unpaid" }]} onChange={(event) => setStatus(event.target.value)} /></div>
      {can("finance", "create") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Record expense</Button>}
    </div>
    {expenses.isError ? <ErrorNote error={expenses.error} /> : expenses.isPending ? <Skeleton className="h-40" /> : all.length === 0 ? <EmptyState icon={Wallet} title="No expenses recorded" body="Event costs will appear here." /> : records.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No matching expenses.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Date</th><th className="font-medium">Expense / supplier</th>{!eventId && <th className="font-medium">Event</th>}<th className="font-medium">Status</th><th className="text-right font-medium">Amount</th><th /></tr></thead><tbody className="divide-y">{records.map((expense) => <tr key={expense.id}>
      <td className="py-4">{formatDate(expense.expense_date)}</td>
      <td><p className="font-medium">{expense.description}</p><p className="text-xs text-muted-foreground">{EXPENSE_CATEGORIES.find((category) => category.value === expense.category)?.label ?? expense.category}{expense.supplier ? ` · ${expense.supplier}` : ""}</p>{expense.reference && <p className="text-xs text-muted-foreground">{expense.reference}</p>}{expense.notes && <p className="max-w-xs whitespace-pre-wrap text-xs text-muted-foreground">{expense.notes}</p>}</td>
      {!eventId && <td><Link className="hover:underline" to="/app/events/$eventId" params={{ eventId: expense.event_id }}>{expense.event?.name ?? "Event"}</Link></td>}
      <td><Pill tone={expense.is_paid ? "success" : "warning"}>{expense.is_paid ? "Paid" : "Unpaid"}</Pill></td><td className="text-right font-medium">{formatMoney(expense.amount, currency)}</td>
      <td><div className="flex justify-end">{can("finance", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit expense ${expense.description}`} onClick={() => { setEditing(expense); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("finance", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete expense ${expense.description}`} onClick={() => setDeleting(expense)}><Trash2 className="size-4" /></Button>}</div></td>
    </tr>)}</tbody></table></div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit expense" : "Record expense"}</DialogTitle><DialogDescription>Record the full cost, including any taxes, against its event.</DialogDescription></DialogHeader>{open && <ExpenseForm expense={editing} {...(eventId ? { fixedEventId: eventId } : {})} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(value) => !value && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this expense?</AlertDialogTitle><AlertDialogDescription>“{deleting?.description}” will be permanently removed and recorded costs will update.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}

function ExpenseSummary({ label, amount, loading }: { label: string; amount: number; loading: boolean }) {
  const { currency } = useOrg();
  return <div className="min-w-0 rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p>{loading ? <Skeleton className="mt-2 h-6" /> : <p className={`mt-1 break-words font-display text-lg font-semibold ${amount < 0 ? "text-destructive" : ""}`}>{formatMoney(amount, currency)}</p>}</div>;
}