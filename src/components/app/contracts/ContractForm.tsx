import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField, num } from "@/components/app/forms/FormField";
import { fdText } from "@/lib/form-data";
import { logActivity, useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import type { Contract } from "@/lib/contracts";

export function ContractForm({ contract, onDone }: { contract: Contract | null; onDone?: () => void }) {
  const { orgId, userId } = useOrg();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = useToday();
  const [eventId, setEventId] = useState(contract?.event_id ?? "");
  const [clientName, setClientName] = useState(contract?.client_name ?? "");
  const events = useQuery({
    queryKey: ["events", orgId, "contract-options"],
    queryFn: async () => {
      const { data, error } = await supabase.from("events").select("id, name, client:clients(full_name, company_name)").eq("organization_id", orgId).order("start_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      if (!eventId) throw new Error("Choose an event.");
      const title = fdText(fd, "title");
      if (!title) throw new Error("Enter a title.");
      const values = { event_id: eventId, title, client_name: clientName.trim(), issue_date: fdText(fd, "issue_date"), scope: fdText(fd, "scope"), terms: fdText(fd, "terms"), agreement_amount: num(fd, "agreement_amount") ?? 0 };
      const result = contract
        ? await supabase.from("contracts").update(values).eq("id", contract.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("contracts").insert({ ...values, organization_id: orgId, created_by: userId, contract_number: 0 }).select("id").single();
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, "contract_saved", `Saved contract: ${title}`);
      return result.data.id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["contracts", orgId] });
      await qc.invalidateQueries({ queryKey: ["contract", orgId, id] });
      toast.success("Contract saved");
      onDone?.();
      if (!contract) await navigate({ to: "/app/contracts/$contractId", params: { contractId: id } });
    },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); save.mutate(new FormData(event.currentTarget)); }}>
    <FormField label="Event"><NativeSelect aria-label="Contract event" value={eventId} placeholder="Choose an event" options={(events.data ?? []).map((event) => ({ value: event.id, label: event.name }))} onChange={(event) => { setEventId(event.target.value); const selected = events.data?.find((item) => item.id === event.target.value); setClientName(selected?.client?.company_name || selected?.client?.full_name || ""); }} /></FormField>
    <FormField label="Title" htmlFor="contract-title"><Input id="contract-title" name="title" defaultValue={contract?.title ?? "Event service agreement"} required /></FormField>
    <FormField label="Client / contracting party" htmlFor="contract-client"><Input id="contract-client" value={clientName} onChange={(event) => setClientName(event.target.value)} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Issue date" htmlFor="contract-date"><Input id="contract-date" name="issue_date" type="date" required defaultValue={contract?.issue_date ?? today} /></FormField><FormField label="Agreement value" htmlFor="contract-value"><Input id="contract-value" name="agreement_amount" type="number" min="0" step="0.01" defaultValue={contract?.agreement_amount ?? 0} /></FormField></div>
    <FormField label="Scope of services" htmlFor="contract-scope"><Textarea id="contract-scope" name="scope" rows={5} defaultValue={contract?.scope ?? ""} /></FormField>
    <FormField label="Terms & conditions" htmlFor="contract-terms"><Textarea id="contract-terms" name="terms" rows={8} defaultValue={contract?.terms ?? ""} /></FormField>
    <div className="flex justify-end gap-2">{onDone && <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>}<Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save draft"}</Button></div>
  </form>;
}