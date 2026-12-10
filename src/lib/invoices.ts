import type { Database } from "@/integrations/supabase/types";
import type { Tone } from "@/components/app/ui";

export type Invoice = Database["public"]["Tables"]["invoices"]["Row"];
export type InvoiceDisplayStatus = "draft" | "cancelled" | "paid" | "partial" | "overdue" | "issued";

export function paidForInvoice(payments: readonly Pick<Database["public"]["Tables"]["payments"]["Row"], "invoice_id" | "amount">[], invoiceId: string): number {
  return payments.filter((payment) => payment.invoice_id === invoiceId).reduce((sum, payment) => sum + payment.amount, 0);
}

export function invoiceDisplayStatus(status: string, total: number, paid: number, dueDate: string | null, today: string): InvoiceDisplayStatus {
  if (status === "draft" || status === "cancelled") return status;
  if (paid >= total && total > 0) return "paid";
  if (paid > 0) return "partial";
  if (dueDate !== null && dueDate < today) return "overdue";
  return "issued";
}

export const INVOICE_STATUSES: { value: InvoiceDisplayStatus; label: string }[] = [
  { value: "draft", label: "Draft" },
  { value: "issued", label: "Issued" },
  { value: "partial", label: "Part paid" },
  { value: "paid", label: "Paid" },
  { value: "overdue", label: "Overdue" },
  { value: "cancelled", label: "Cancelled" },
];

export function invoiceTone(status: InvoiceDisplayStatus): Tone {
  if (status === "paid") return "success";
  if (status === "partial" || status === "issued") return "gold";
  if (status === "overdue" || status === "cancelled") return "danger";
  return "neutral";
}
