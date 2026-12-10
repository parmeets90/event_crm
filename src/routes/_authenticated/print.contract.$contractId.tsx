import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorNote } from "@/components/app/ui";
import { ContractDocument } from "@/components/app/contracts/ContractDocument";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/_authenticated/print/contract/$contractId")({
  head: () => ({ meta: [
    { title: `Client contract · ${BRAND.name}` },
    { name: "description", content: "Print a client event agreement with terms and signing records." },
    { property: "og:title", content: `Client contract · ${BRAND.name}` },
    { property: "og:description", content: "A clean printable event agreement." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: PrintContract,
});

function PrintContract() {
  const { contractId } = Route.useParams();
  const contract = useQuery({
    queryKey: ["contract-print", contractId],
    queryFn: async () => {
      const { data, error } = await supabase.from("contracts").select("*").eq("id", contractId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This contract does not exist or you do not have access to it.");
      const settings = await supabase.from("organization_settings").select("currency").eq("organization_id", data.organization_id).single();
      if (settings.error) throw settings.error;
      return { record: data, currency: settings.data.currency };
    },
  });
  return <main className="min-h-screen bg-background px-4 py-8 print:p-0">
    {contract.isError ? <ErrorNote error={contract.error} /> : contract.isPending ? <Skeleton className="mx-auto h-96 max-w-3xl" /> : <>
      <div className="mx-auto mb-4 flex max-w-3xl justify-end print:hidden"><Button onClick={() => window.print()}><Printer className="size-4" /> Print / save as PDF</Button></div>
      <ContractDocument contract={contract.data.record} currency={contract.data.currency} />
    </>}
  </main>;
}