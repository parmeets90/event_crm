import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState, type DragEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { Download, KanbanSquare, List, Plus, Search, Target, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, PageHeader, Pill, priorityTone, stageTone } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useQuickCreate } from "@/components/app/quick-create";
import { useOrg } from "@/lib/org";
import { LEAD_SOURCES, LEAD_STAGES, PRIORITIES, labelOf, type LeadStage } from "@/lib/constants";
import { code, formatCompactMoney, formatDate } from "@/lib/format";
import { scoreLead } from "@/lib/lead-score";
import { downloadText, parseCsv, toCsv } from "@/lib/csv";
import { cn } from "@/lib/utils";

const search = z.object({
  view: z.string().optional(),
  q: z.string().optional(),
  stage: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/app/leads/")({
  validateSearch: search,
  component: LeadsPage,
});

function useLeads() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ["leads", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*, assignee:profiles!leads_assigned_to_fkey(full_name)").eq("organization_id", orgId).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
}
type LeadRow = NonNullable<ReturnType<typeof useLeads>["data"]>[number];

function LeadsPage() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const view = s.view === "board" ? "board" : "list";
  const { orgId, userId, can } = useOrg();
  const quick = useQuickCreate();
  const leads = useLeads();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);

  const filtered = useMemo(() => {
    const term = (s.q ?? "").toLowerCase();
    return (leads.data ?? []).filter((l) =>
      (!s.stage || l.stage === s.stage) &&
      (!term || [l.contact_name, l.company_name, l.event_title, l.email, l.phone].some((v) => v?.toLowerCase().includes(term))));
  }, [leads.data, s.q, s.stage]);

  const bulk = useMutation({
    mutationFn: async (op: { kind: "delete" } | { kind: "stage"; stage: LeadStage }) => {
      const ids = [...selected];
      const r = op.kind === "delete" ? await supabase.from("leads").delete().in("id", ids) : await supabase.from("leads").update({ stage: op.stage }).in("id", ids);
      if (r.error) throw r.error;
    },
    onSuccess: async () => { setSelected(new Set()); await qc.invalidateQueries({ queryKey: ["leads", orgId] }); toast.success("Leads updated"); },
    onError: (e) => toast.error(e.message),
  });

  const importCsv = useMutation({
    mutationFn: async (file: File) => {
      const rows = parseCsv(await file.text());
      const valid = rows.filter((r) => (r["contact_name"] ?? r["name"] ?? "").length >= 2);
      if (valid.length === 0) throw new Error("No rows with a contact_name column found");
      const { error } = await supabase.from("leads").insert(valid.slice(0, 500).map((r) => ({
        organization_id: orgId, created_by: userId, lead_number: 0,
        contact_name: r["contact_name"] ?? r["name"] ?? "",
        company_name: r["company_name"] || null, phone: r["phone"] || null, email: r["email"] || null,
        event_title: r["event_title"] || null, event_category: r["event_category"] || null,
        event_date: /^\d{4}-\d{2}-\d{2}$/.test(r["event_date"] ?? "") ? (r["event_date"] ?? null) : null,
        event_location: r["event_location"] || null,
        source: LEAD_SOURCES.some((x) => x.value === r["source"]) ? (r["source"] ?? "manual") : "manual",
      })));
      if (error) throw error;
      return valid.length;
    },
    onSuccess: async (n) => { await qc.invalidateQueries({ queryKey: ["leads", orgId] }); toast.success(`Imported ${n} lead(s)`); },
    onError: (e) => toast.error(e.message),
  });

  function exportCsv() {
    downloadText("leads.csv", toCsv(filtered.map((l) => ({
      lead_id: code("L", l.lead_number), contact_name: l.contact_name, company_name: l.company_name, phone: l.phone, email: l.email,
      event_title: l.event_title, event_category: l.event_category, event_date: l.event_date, event_location: l.event_location,
      guest_count: l.guest_count, budget_min: l.budget_min, budget_max: l.budget_max, source: l.source, stage: l.stage, priority: l.priority,
    }))));
  }

  const toggle = (id: string) => setSelected((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <>
      <PageHeader title={view === "board" ? "Lead pipeline" : "Leads"} subtitle="Track every enquiry from first contact to booking." actions={
        <>
          <div className="flex rounded-md border bg-card p-0.5">
            <Button size="sm" variant={view === "list" ? "secondary" : "ghost"} className="h-7" onClick={() => void navigate({ search: (p) => ({ ...p, view: "list" }) })}><List className="size-4" /> List</Button>
            <Button size="sm" variant={view === "board" ? "secondary" : "ghost"} className="h-7" onClick={() => void navigate({ search: (p) => ({ ...p, view: "board" }) })}><KanbanSquare className="size-4" /> Board</Button>
          </div>
          {can("leads", "export") && <Button size="sm" variant="outline" onClick={exportCsv}><Download className="size-4" /> Export</Button>}
          {can("leads", "create") && (
            <>
              <Button size="sm" variant="outline" disabled={importCsv.isPending} onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Import</Button>
              <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) importCsv.mutate(f); e.target.value = ""; }} />
              <Button size="sm" onClick={() => quick("lead")}><Plus className="size-4" /> New lead</Button>
            </>
          )}
        </>
      } />

      <div className="mb-4 grid gap-2 sm:flex sm:items-center">
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="bg-card pl-9" placeholder="Search name, phone, event…" defaultValue={s.q ?? ""}
            onChange={(e) => { const v = e.target.value; void navigate({ search: (p) => ({ ...p, q: v || undefined }), replace: true }); }} />
        </div>
        {view === "list" && (
          <div className="sm:w-52">
            <NativeSelect value={s.stage ?? ""} placeholder="All stages" options={LEAD_STAGES} aria-label="Filter by stage"
              onChange={(e) => { const v = e.target.value; void navigate({ search: (p) => ({ ...p, stage: v || undefined }) }); }} />
          </div>
        )}
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
            <span className="text-sm text-muted-foreground">{selected.size} selected</span>
            {can("leads", "edit") && (
              <div className="w-44"><NativeSelect value="" placeholder="Move to stage…" options={LEAD_STAGES} aria-label="Move selected to stage"
                onChange={(e) => { const st = LEAD_STAGES.find((x) => x.value === e.target.value); if (st) bulk.mutate({ kind: "stage", stage: st.value }); }} /></div>
            )}
            {can("leads", "delete") && <Button size="sm" variant="outline" className="text-destructive" onClick={() => setConfirmDelete(true)}><Trash2 className="size-4" /> Delete</Button>}
          </div>
        )}
      </div>

      {leads.isError && <ErrorNote error={leads.error} />}
      {leads.isPending ? <Skeleton className="h-96 rounded-xl" /> : (leads.data ?? []).length === 0 ? (
        <EmptyState icon={Target} title="No leads yet" body="Add your first enquiry or import a CSV with a contact_name column." action={can("leads", "create") && <Button onClick={() => quick("lead")}>Add a lead</Button>} />
      ) : view === "board" ? <Board leads={filtered} /> : (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-10"><Checkbox aria-label="Select all" checked={filtered.length > 0 && selected.size === filtered.length} onCheckedChange={(c) => setSelected(c ? new Set(filtered.map((l) => l.id)) : new Set())} /></TableHead>
                  <TableHead>Lead</TableHead><TableHead>Event</TableHead><TableHead>Budget</TableHead><TableHead>Stage</TableHead><TableHead>Score</TableHead><TableHead>Owner</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell><Checkbox aria-label={`Select ${l.contact_name}`} checked={selected.has(l.id)} onCheckedChange={() => toggle(l.id)} /></TableCell>
                    <TableCell>
                      <Link to="/app/leads/$leadId" params={{ leadId: l.id }} className="font-medium hover:underline">{l.contact_name}</Link>
                      <p className="text-xs text-muted-foreground">{code("L", l.lead_number)} · {labelOf(LEAD_SOURCES, l.source)}</p>
                    </TableCell>
                    <TableCell><p className="max-w-56 truncate">{l.event_title ?? l.event_category ?? "—"}</p><p className="text-xs text-muted-foreground">{formatDate(l.event_date)}</p></TableCell>
                    <TableCell className="whitespace-nowrap text-sm">{l.budget_max ? formatCompactMoney(l.budget_max) : "—"}</TableCell>
                    <TableCell><Pill tone={stageTone(l.stage)}>{labelOf(LEAD_STAGES, l.stage)}</Pill></TableCell>
                    <TableCell><ScoreBadge lead={l} /></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{l.assignee?.full_name ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y md:hidden">
            {filtered.map((l) => (
              <li key={l.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
                <Checkbox aria-label={`Select ${l.contact_name}`} checked={selected.has(l.id)} onCheckedChange={() => toggle(l.id)} />
                <Link to="/app/leads/$leadId" params={{ leadId: l.id }} className="min-w-0">
                  <p className="truncate font-medium">{l.contact_name}</p>
                  <p className="truncate text-xs text-muted-foreground">{l.event_title ?? "—"} · {formatDate(l.event_date)}</p>
                </Link>
                <Pill tone={stageTone(l.stage)}>{labelOf(LEAD_STAGES, l.stage)}</Pill>
              </li>
            ))}
          </ul>
          {filtered.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No leads match these filters.</p>}
        </div>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {selected.size} lead(s)?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the leads and their activity history.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => bulk.mutate({ kind: "delete" })}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function ScoreBadge({ lead }: { lead: LeadRow }) {
  const v = scoreLead({ ...lead, budget_max: lead.budget_max });
  return <span className={cn("inline-flex w-9 justify-center rounded-md py-0.5 text-xs font-semibold tabular-nums", v >= 70 ? "bg-success-soft text-success" : v >= 40 ? "bg-champagne-soft text-champagne-foreground" : "bg-muted text-muted-foreground")}>{v}</span>;
}

function Board({ leads }: { leads: LeadRow[] }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const [over, setOver] = useState<LeadStage | null>(null);
  const move = useMutation({
    mutationFn: async ({ id, stage }: { id: string; stage: LeadStage }) => {
      const { error } = await supabase.from("leads").update({ stage }).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, stage }) => {
      await qc.cancelQueries({ queryKey: ["leads", orgId] });
      const prev = qc.getQueryData<LeadRow[]>(["leads", orgId]);
      qc.setQueryData<LeadRow[]>(["leads", orgId], (old) => old?.map((l) => (l.id === id ? { ...l, stage } : l)));
      return { prev };
    },
    onError: (e, _v, ctx) => { if (ctx?.prev) qc.setQueryData(["leads", orgId], ctx.prev); toast.error(e.message); },
    onSettled: () => void qc.invalidateQueries({ queryKey: ["leads", orgId] }),
  });
  const onDrop = (e: DragEvent, stage: LeadStage) => {
    e.preventDefault(); setOver(null);
    const id = e.dataTransfer.getData("text/plain");
    if (id && can("leads", "edit")) move.mutate({ id, stage });
  };
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      <div className="flex gap-3">
        {LEAD_STAGES.map((st) => {
          const items = leads.filter((l) => l.stage === st.value);
          const total = items.reduce((s, l) => s + (l.budget_max ?? 0), 0);
          return (
            <section key={st.value} onDragOver={(e) => { e.preventDefault(); setOver(st.value); }} onDragLeave={() => setOver(null)} onDrop={(e) => onDrop(e, st.value)}
              className={cn("flex w-72 shrink-0 flex-col rounded-xl border bg-muted/50 transition-colors", over === st.value && "border-ring bg-champagne-soft/40")}>
              <header className="flex items-center justify-between px-3 py-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide">{st.label} <span className="ml-1 font-normal text-muted-foreground">{items.length}</span></h3>
                {total > 0 && <span className="text-xs text-muted-foreground">{formatCompactMoney(total)}</span>}
              </header>
              <div className="grid min-h-24 gap-2 px-2 pb-2">
                {items.map((l) => (
                  <Link key={l.id} to="/app/leads/$leadId" params={{ leadId: l.id }} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}
                    className="block rounded-lg border bg-card p-3 shadow-xs transition-shadow hover:shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-sm font-medium">{l.contact_name}</p>
                      <ScoreBadge lead={l} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{l.event_title ?? l.event_category ?? "No event details"}</p>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{formatDate(l.event_date, "d MMM")}</span>
                      {l.priority !== "medium" && <Pill tone={priorityTone(l.priority)}>{labelOf(PRIORITIES, l.priority)}</Pill>}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
