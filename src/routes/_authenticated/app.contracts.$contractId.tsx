import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, FileOutput, Printer, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { FormField } from "@/components/app/forms/FormField";
import { ContractForm } from "@/components/app/contracts/ContractForm";
import { ContractDocument } from "@/components/app/contracts/ContractDocument";
import { logActivity, useOrg } from "@/lib/org";
import { fdText } from "@/lib/form-data";
import { canIssueContract, validSigningRecord } from "@/lib/contracts";
import { code } from "@/lib/format";
import { useToday } from "@/lib/use-today";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/app/contracts/$contractId")({
  head: () => ({ meta: [
    { title: `Event contract · ${BRAND.name}` },
    { name: "description", content: "Edit a draft event agreement, issue locked terms or record offline signing." },
    { property: "og:title", content: `Event contract · ${BRAND.name}` },
    { property: "og:description", content: "Event contract details and signing records." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ContractPage,
});

function ContractPage() {
  const { contractId } = Route.useParams();
  const { orgId, userId, can, currency } = useOrg();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const today = useToday();
  const [confirm, setConfirm] = useState<"issued" | "cancelled" | "delete" | null>(null);
  const [signing, setSigning] = useState(false);
  const contract = useQuery({
    queryKey: ["contract", orgId, contractId],
    queryFn: async () => {
      const { data, error } = await supabase.from("contracts").select("*").eq("organization_id", orgId).eq("id", contractId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This contract does not exist or you do not have access to it.");
      return data;
    },
  });
  const action = useMutation({
    mutationFn: async ({ status, form }: { status: "issued" | "cancelled" | "signed" | "delete"; form?: FormData }) => {
      let signingValues = {};
      if (status === "signed") {
        if (!form) throw new Error("Enter the signing details.");
        const signed_by = fdText(form, "signed_by"), signed_on = fdText(form, "signed_on"), signature_reference = fdText(form, "signature_reference");
        if (!validSigningRecord(signed_by, signed_on, signature_reference)) throw new Error("Signer, signing date and reference are required.");
        signingValues = { signed_by, signed_on, signature_reference };
      }
      const result = status === "delete"
        ? await supabase.from("contracts").delete().eq("id", contractId).eq("organization_id", orgId).select("id").single()
        : await supabase.from("contracts").update({ status, ...signingValues }).eq("id", contractId).eq("organization_id", orgId).select("id").single();
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", contract.data?.event_id ?? null, `contract_${status}`, `Contract ${code("C", contract.data?.contract_number ?? 0)} ${status === "signed" ? "signing recorded manually" : status}`);
      return status;
    },
    onSuccess: async (status) => {
      setConfirm(null); setSigning(false);
      await qc.invalidateQueries({ queryKey: ["contracts", orgId] });
      await qc.invalidateQueries({ queryKey: ["contract", orgId, contractId] });
      await qc.invalidateQueries({ queryKey: ["activity", orgId] });
      toast.success(status === "signed" ? "Signing recorded" : status === "delete" ? "Contract deleted" : `Contract ${status}`);
      if (status === "delete") await navigate({ to: "/app/contracts" });
    },
    onError: (error) => toast.error(error.message),
  });
  if (contract.isError) return <ErrorNote error={contract.error} />;
  if (contract.isPending) return <Skeleton className="h-96" />;
  const c = contract.data;
  const editable = can("documents", "edit");
  return <>
    <Link className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground" to="/app/contracts"><ArrowLeft className="size-4" /> Contracts</Link>
    <PageHeader title={c.title} subtitle={`${code("C", c.contract_number)} · ${c.event_name}`} actions={<>
      <Pill tone={c.status === "signed" ? "success" : c.status === "issued" ? "gold" : "neutral"}>{c.status}</Pill>
      <Button variant="outline" onClick={() => navigate({ to: "/print/contract/$contractId", params: { contractId } }).catch(() => toast.error("Could not open client copy"))}><Printer className="size-4" /> Client PDF</Button>
      {editable && c.status === "draft" && <Button disabled={!canIssueContract(c) || action.isPending} onClick={() => setConfirm("issued")}><FileOutput className="size-4" /> Issue contract</Button>}
      {editable && c.status === "issued" && <Button onClick={() => setSigning(true)}><Check className="size-4" /> Record signing</Button>}
      {editable && (c.status === "draft" || c.status === "issued") && <Button variant="outline" onClick={() => setConfirm("cancelled")}><X className="size-4" /> Cancel contract</Button>}
      {can("documents", "delete") && c.status === "draft" && <Button variant="ghost" size="icon" aria-label="Delete contract" onClick={() => setConfirm("delete")}><Trash2 className="size-4" /></Button>}
    </>} />
    <Link className="mb-5 inline-block text-sm text-muted-foreground hover:underline" to="/app/events/$eventId" params={{ eventId: c.event_id }}>Open event</Link>
    {c.status === "draft" && editable ? <div className="max-w-3xl"><p className="mb-4 text-xs text-muted-foreground">Save the client, scope and terms before issuing. Issuing locks this agreement; have the terms legally reviewed first.</p><ContractForm key={c.updated_at} contract={c} /></div> : <ContractDocument contract={c} currency={currency} />}
    <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{confirm === "issued" ? "Issue and lock this contract?" : confirm === "delete" ? "Delete this draft?" : "Cancel this contract?"}</AlertDialogTitle><AlertDialogDescription>{confirm === "issued" ? "The saved client, event details, scope and terms will be locked. This does not send the document or collect a signature." : confirm === "delete" ? "This draft will be permanently removed." : "The contract will be retained as cancelled and cannot be changed afterwards."}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Back</AlertDialogCancel><AlertDialogAction disabled={action.isPending} onClick={() => confirm && action.mutate({ status: confirm })}>Confirm</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    <Dialog open={signing} onOpenChange={setSigning}><DialogContent><DialogHeader><DialogTitle>Record offline signing</DialogTitle><DialogDescription>Record an agreement already signed outside EventFlow. No electronic signature is collected or verified.</DialogDescription></DialogHeader><form className="grid gap-4" onSubmit={(event: FormEvent<HTMLFormElement>) => { event.preventDefault(); action.mutate({ status: "signed", form: new FormData(event.currentTarget) }); }}>
      <FormField label="Signed by" htmlFor="signed-by"><Input id="signed-by" name="signed_by" required /></FormField>
      <FormField label="Signing date" htmlFor="signed-on"><Input id="signed-on" name="signed_on" type="date" required defaultValue={today} /></FormField>
      <FormField label="Signed document / evidence reference" htmlFor="signature-reference"><Input id="signature-reference" name="signature_reference" required /></FormField>
      <Button type="submit" disabled={action.isPending}>Save signing record</Button>
    </form></DialogContent></Dialog>
  </>;
}