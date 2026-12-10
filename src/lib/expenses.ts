import type { Database } from "@/integrations/supabase/types";

export type Expense = Database["public"]["Tables"]["expenses"]["Row"];
export const EXPENSE_CATEGORIES = [
  { value: "decor", label: "Décor" },
  { value: "catering", label: "Catering" },
  { value: "venue", label: "Venue" },
  { value: "production", label: "Production" },
  { value: "transport", label: "Transport" },
  { value: "staff", label: "Staff" },
  { value: "other", label: "Other" },
];

export function expenseTotals(records: readonly Pick<Expense, "amount" | "is_paid">[], budget?: number) {
  const total = records.reduce((sum, record) => sum + record.amount, 0);
  const paid = records.filter((record) => record.is_paid).reduce((sum, record) => sum + record.amount, 0);
  return { total, paid, unpaid: total - paid, remaining: budget === undefined ? null : budget - total };
}