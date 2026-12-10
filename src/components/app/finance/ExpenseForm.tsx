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
import { useToday } from "@/lib/use-today";
import { EXPENSE_CATEGORIES, type Expense } from "@/lib/expenses";

export function ExpenseForm({ expense, fixedEventId, onDone }: { expense: Expense | null; fixedEventId?: string; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const [eventId, setEventId] = useState(expense?.event_id ?? fixedEventId ?? "");
  const events = useQuery({
    queryKey: ["events", orgId, "expense-options"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("id, name").eq("organization_id", orgId).order("start_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: !fixedEventId,
  });
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const amount = num(fd, "amount") ?? 0;
      const description = fdText(fd, "description").trim();
      const expense_date = fdText(fd, "expense_date");
      if (!eventId) throw new Error("Choose an event.");
      if (!description) throw new Error("Enter an expense description.");
      if (amount <= 0) throw new Error("Amount must be greater than zero.");
      if (!expense_date) throw new Error("Choose an expense date.");
      const values = { event_id: eventId, description, expense_date, amount, category: fdText(fd, "category"), supplier: str(fd, "supplier"), is_paid: fdText(fd, "status") === "paid", reference: str(fd, "reference"), notes: str(fd, "notes") };
      const result = expense
        ? await supabase.from("expenses").update(values).eq("id", expense.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("expenses").insert({ ...values, organization_id: orgId, recorded_by: userId }).select("id").single();
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, expense ? "expense_updated" : "expense_recorded", `${expense ? "Updated" : "Recorded"} expense: ${description}`);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["expenses", orgId] });
      await qc.invalidateQueries({ queryKey: ["activity", orgId] });
      toast.success(expense ? "Expense updated" : "Expense recorded");
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
    {!fixedEventId && <FormField label="Event"><NativeSelect aria-label="Expense event" value={eventId} placeholder="Choose an event" options={(events.data ?? []).map((event) => ({ value: event.id, label: event.name }))} onChange={(event) => setEventId(event.target.value)} /></FormField>}
    <FormField label="Description" htmlFor="expense-description"><Input id="expense-description" name="description" required defaultValue={expense?.description ?? ""} autoFocus /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Amount" htmlFor="expense-amount"><Input id="expense-amount" name="amount" type="number" min="0.01" step="0.01" required defaultValue={expense?.amount ?? ""} /></FormField><FormField label="Expense date" htmlFor="expense-date"><Input id="expense-date" name="expense_date" type="date" required defaultValue={expense?.expense_date ?? today} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Category"><NativeSelect aria-label="Expense category" name="category" options={EXPENSE_CATEGORIES} defaultValue={expense?.category ?? "other"} /></FormField><FormField label="Payment status"><NativeSelect aria-label="Expense payment status" name="status" options={[{ value: "unpaid", label: "Unpaid" }, { value: "paid", label: "Paid" }]} defaultValue={expense?.is_paid ? "paid" : "unpaid"} /></FormField></div>
    <FormField label="Supplier" htmlFor="expense-supplier"><Input id="expense-supplier" name="supplier" defaultValue={expense?.supplier ?? ""} /></FormField>
    <FormField label="Bill / transaction reference" htmlFor="expense-reference"><Input id="expense-reference" name="reference" defaultValue={expense?.reference ?? ""} /></FormField>
    <FormField label="Notes" htmlFor="expense-notes"><Textarea id="expense-notes" name="notes" rows={2} defaultValue={expense?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : expense ? "Save expense" : "Record expense"}</Button></div>
  </form>;
}