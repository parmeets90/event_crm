import type { Database } from "@/integrations/supabase/types";

export type PaymentMilestone = Database["public"]["Tables"]["payment_milestones"]["Row"];
export type Payment = Database["public"]["Tables"]["payments"]["Row"];

export const PAYMENT_METHODS = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "upi", label: "UPI" },
  { value: "cheque", label: "Cheque" },
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
  { value: "other", label: "Other" },
];

export type MilestoneStatus = "paid" | "partial" | "overdue" | "due";

export function milestoneStatus(amount: number, paid: number, dueDate: string, today: string): MilestoneStatus {
  if (paid >= amount) return "paid";
  if (dueDate < today) return "overdue";
  if (paid > 0) return "partial";
  return "due";
}

export function paidForMilestone(payments: readonly Pick<Payment, "milestone_id" | "amount">[], milestoneId: string): number {
  return payments.filter((payment) => payment.milestone_id === milestoneId).reduce((sum, payment) => sum + payment.amount, 0);
}

export function scheduleTotals(milestones: readonly Pick<PaymentMilestone, "id" | "amount" | "due_date">[], payments: readonly Pick<Payment, "milestone_id" | "amount">[], today: string) {
  const scheduled = milestones.reduce((sum, milestone) => sum + milestone.amount, 0);
  const received = payments.reduce((sum, payment) => sum + payment.amount, 0);
  let outstanding = 0;
  let overdue = 0;
  for (const milestone of milestones) {
    const remaining = Math.max(0, milestone.amount - paidForMilestone(payments, milestone.id));
    outstanding += remaining;
    if (milestone.due_date < today) overdue += remaining;
  }
  return { scheduled, received, outstanding, overdue };
}
