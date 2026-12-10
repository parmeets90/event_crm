import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileSignature, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { ContractForm } from "@/components/app/contracts/ContractForm";
import { useOrg } from "@/lib/org";
import { code, formatDate, formatMoney } from "@/lib/format";
import { CONTRACT_STATUSES } from "@/lib/contracts";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/app/contracts/")({
  head: () => ({ meta: [
    { title: `Contracts · ${BRAND.name}` },
    { name: "description", content: "Prepare event agreements and track issued contracts and offline signing records." },
    { property: "og:title", content: `Contracts · ${BRAND.name}` },
    { property: "og:description", content: "Event agreements, terms and signing records in one workspace." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ContractsPage,
});

function ContractsPage() {
  const { orgId, can, currency } = useOrg();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const allowed = can("documents", "view");
  const contracts = useQuery({
    queryKey: ["contracts", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("contracts").select("*").eq("organization_id", orgId).order("contract_number", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const records = (contracts.data ?? []).filter((contract) => (!status || contract.status === status) && `${contract.title} ${contract.client_name} ${contract.event_name}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeader title="Contracts" subtitle="Event agreements and offline signing records." actions={can("documents", "create") ? <Button onClick={() => setOpen(true)}><Plus className="size-4" /> New contract</Button> : undefined} />
    {!allowed ? <p className="text-sm text-muted-foreground">Your role does not have access to contracts.</p> : <>
      <div className="mb-4 flex flex-wrap gap-3"><Input aria-label="Search contracts" placeholder="Search client, event or title" className="sm:max-w-xs" value={search} onChange={(event) => setSearch(event.target.value)} /><div className="w-40"><NativeSelect aria-label="Contract status filter" value={status} placeholder="All statuses" options={CONTRACT_STATUSES} onChange={(event) => setStatus(event.target.value)} /></div></div>
      {contracts.isError ? <ErrorNote error={contracts.error} /> : contracts.isPending ? <Skeleton className="h-64" /> : records.length === 0 ? <EmptyState icon={FileSignature} title="No contracts found" body="Event agreements will appear here." /> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3">Number / title</th><th>Client / event</th><th>Issue date</th><th>Status</th><th className="text-right">Value</th></tr></thead><tbody className="divide-y">{records.map((contract) => <tr key={contract.id}><td className="py-4"><Link className="font-medium hover:underline" to="/app/contracts/$contractId" params={{ contractId: contract.id }}>{contract.title}</Link><p className="text-xs text-muted-foreground">{code("C", contract.contract_number)}</p></td><td>{contract.client_name || "—"}<p className="text-xs text-muted-foreground">{contract.event_name}</p></td><td>{formatDate(contract.issue_date)}</td><td><Pill tone={contract.status === "signed" ? "success" : contract.status === "issued" ? "gold" : "neutral"}>{CONTRACT_STATUSES.find((item) => item.value === contract.status)?.label}</Pill></td><td className="text-right">{formatMoney(contract.agreement_amount, currency)}</td></tr>)}</tbody></table></div>}
    </>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>New contract</DialogTitle><DialogDescription>Create a draft agreement for an event. Have your terms legally reviewed before issuing.</DialogDescription></DialogHeader>{open && <ContractForm contract={null} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
  </>;
}