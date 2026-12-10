import type { Database } from "@/integrations/supabase/types";

export type Contract = Database["public"]["Tables"]["contracts"]["Row"];
export const CONTRACT_STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "issued", label: "Issued" },
  { value: "signed", label: "Signed" },
  { value: "cancelled", label: "Cancelled" },
];

export function canIssueContract(contract: Pick<Contract, "status" | "title" | "client_name" | "scope" | "terms">) {
  return contract.status === "draft" && [contract.title, contract.client_name, contract.scope, contract.terms].every((value) => value.trim().length > 0);
}

export function validSigningRecord(signer: string, date: string, reference: string) {
  return signer.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date) && reference.trim().length > 0;
}