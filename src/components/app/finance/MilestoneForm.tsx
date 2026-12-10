import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, num } from "@/components/app/forms/FormField";
import { fdText } from "@/lib/form-data";
import { logActivity, useOrg } from "@/lib/org";
import { formatMoney } from "@/lib/format";
import type { PaymentMilestone } from "@/lib/payments";

export function MilestoneForm({ eventId, milestone, onDone }: { eventId: string; milestone: PaymentMilestone | null; onDone: () => void }) {
  const { orgId, userId, currency } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const title = fdText(fd, "title").trim();
      const amount = num(fd, "amount") ?? 0;
      const due_date = fdText(fd, "due_date");
      if (!title) throw new Error("Name the payment milestone.");
      if (amount <= 0) throw new Error("Amount must be greater than zero.");
      if (!due_date) throw new Error("Choose a due date.");
      const result = milestone
        ? await supabase.from("payment_milestones").update({ title, amount, due_date }).eq("id", milestone.id)
        : await supabase.from("payment_milestones").insert({ organization_id: orgId, event_id: eventId, title, amount, due_date });
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, milestone ? "payment_milestone_updated" : "payment_milestone_added", `${title}: ${formatMoney(amount, currency)} due ${due_date}`);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["payment-milestones", orgId] });
      await qc.invalidateQueries({ queryKey: ["activity", orgId] });
      toast.success(milestone ? "Milestone updated" : "Milestone added");
      onDone();
    },
    onError: (error) => toast.error(error.message),
  });
  return (
    <form className="grid gap-4" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
      <FormField label="Milestone name"><Input name="title" defaultValue={milestone?.title ?? ""} placeholder="e.g. Booking advance" autoFocus /></FormField>
      <div className="grid grid-cols-2 gap-3"><FormField label="Amount"><Input name="amount" type="number" min={0.01} step="0.01" defaultValue={milestone?.amount ?? 0} /></FormField><FormField label="Due date"><Input name="due_date" type="date" defaultValue={milestone?.due_date ?? ""} /></FormField></div>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : milestone ? "Save milestone" : "Add milestone"}</Button></div>
    </form>
  );
}
