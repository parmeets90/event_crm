import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { FileText, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, ErrorNote, PageHeader, Pill, quoteTone } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useOrg } from "@/lib/org";
import { QUOTE_STATUSES, labelOf } from "@/lib/constants";
import { code, formatDate, formatMoney } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/quotations/")({
  validateSearch: z.object({ status: z.string().optional() }),
  head: () => ({ meta: [{ title: "Quotations · EventFlow" }, { name: "description", content: "GST quotations with versions." }] }),
  component: QuotationsPage,
});

function QuotationsPage() {
  const { orgId, userId, can, currency } = useOrg();
  const s = Route.useSearch();
  const nav = Route.useNavigate();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["quotations", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("quotations").select("id, quotation_number, version, title, status, total, issue_date, valid_until, client:clients(full_name), event:events(name)").eq("organization_id", orgId).order("quotation_number", { ascending: false }).order("version", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.from("quotations").insert({ organization_id: orgId, created_by: userId, title: "New quotation", quotation_number: 0 }).select("id").single();
      if (error) throw error;
      return data.id;
    },
    onSuccess: async (id) => { await qc.invalidateQueries({ queryKey: ["quotations", orgId] }); void navigate({ to: "/app/quotations/$quotationId", params: { quotationId: id } }); },
    onError: (e) => toast.error(e.message),
  });
  const rows = (q.data ?? []).filter((r) => (s.status ? r.status === s.status : r.status !== "superseded"));
  return (
    <>
      <PageHeader title="Quotations" subtitle="GST-ready quotes with versions, internal margins and client responses." actions={can("quotations", "create") && <Button onClick={() => create.mutate()} disabled={create.isPending}><Plus className="size-4" /> New quotation</Button>} />
      <div className="mb-4 w-48"><NativeSelect aria-label="Status" value={s.status ?? ""} placeholder="All current" options={QUOTE_STATUSES} onChange={(e) => void nav({ search: e.target.value ? { status: e.target.value } : {} })} /></div>
      {q.isError && <ErrorNote error={q.error} />}
      {q.isPending ? <Skeleton className="h-64" /> : rows.length === 0 ? (
        <EmptyState icon={FileText} title="No quotations yet" body="Build a quote with line items, discounts and GST, then record the client's answer." />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <Table>
            <TableHeader><TableRow><TableHead>Number</TableHead><TableHead>Title</TableHead><TableHead className="hidden md:table-cell">Client</TableHead><TableHead className="hidden lg:table-cell">Valid until</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{code("Q", r.quotation_number)}{r.version > 1 ? ` v${r.version}` : ""}</TableCell>
                  <TableCell className="max-w-56 truncate font-medium"><Link to="/app/quotations/$quotationId" params={{ quotationId: r.id }} className="hover:underline">{r.title}</Link></TableCell>
                  <TableCell className="hidden max-w-48 truncate md:table-cell">{r.client?.full_name ?? "—"}</TableCell>
                  <TableCell className="hidden lg:table-cell">{formatDate(r.valid_until)}</TableCell>
                  <TableCell><Pill tone={quoteTone(r.status)}>{labelOf(QUOTE_STATUSES, r.status)}</Pill></TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(r.total, currency)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}
