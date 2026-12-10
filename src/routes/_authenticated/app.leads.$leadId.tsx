import { fdText } from "@/lib/form-data";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { ArrowLeft, CalendarClock, Mail, MapPin, MessageCircle, Pencil, Phone, Trash2, Trophy, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Card, ErrorNote, Pill, priorityTone, stageTone } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { LeadForm } from "@/components/app/forms/LeadForm";
import { logActivity, useOrg } from "@/lib/org";
import { LEAD_SOURCES, LEAD_STAGES, PRIORITIES, labelOf } from "@/lib/constants";
import { code, formatDate, formatMoney } from "@/lib/format";
import { scoreLead } from "@/lib/lead-score";

export const Route = createFileRoute("/_authenticated/app/leads/$leadId")({
  component: LeadDetail,
});

const KINDS = [
  { value: "note", label: "Note" },
  { value: "call", label: "Call" },
  { value: "meeting", label: "Meeting" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
] as const;

function LeadDetail() {
  const { leadId } = Route.useParams();
  const { orgId, userId, can } = useOrg();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [converting, setConverting] = useState(false);
  const [losing, setLosing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const lead = useQuery({
    queryKey: ["lead", leadId],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*, assignee:profiles!leads_assigned_to_fkey(full_name), client:clients(id, full_name)").eq("id", leadId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This lead doesn't exist or you don't have access to it.");
      return data;
    },
  });
  const acts = useQuery({
    queryKey: ["lead-activities", leadId],
    queryFn: async () => {
      const { data, error } = await supabase.from("lead_activities").select("*, actor:profiles!lead_activities_actor_id_fkey(full_name)").eq("lead_id", leadId).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["lead", leadId] });
    await qc.invalidateQueries({ queryKey: ["lead-activities", leadId] });
    await qc.invalidateQueries({ queryKey: ["leads", orgId] });
  };

  const addActivity = useMutation({
    mutationFn: async (fd: FormData) => {
      const body = fdText(fd, "body").trim();
      if (!body) throw new Error("Write something first");
      const kind = KINDS.find((k) => k.value === fd.get("kind"))?.value ?? "note";
      const { error } = await supabase.from("lead_activities").insert({ organization_id: orgId, lead_id: leadId, kind, body, actor_id: userId });
      if (error) throw error;
      const fu = fdText(fd, "follow_up");
      if (fu) {
        const r = await supabase.from("leads").update({ next_follow_up_at: new Date(fu).toISOString() }).eq("id", leadId);
        if (r.error) throw r.error;
      }
    },
    onSuccess: async () => { await refresh(); toast.success("Activity logged"); },
    onError: (e) => toast.error(e.message),
  });

  const setStage = useMutation({
    mutationFn: async (patch: { stage: (typeof LEAD_STAGES)[number]["value"]; lost_reason?: string }) => {
      const { error } = await supabase.from("leads").update(patch).eq("id", leadId);
      if (error) throw error;
    },
    onSuccess: async () => { await refresh(); setLosing(false); },
    onError: (e) => toast.error(e.message),
  });

  const del = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("leads").delete().eq("id", leadId); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["leads", orgId] }); toast.success("Lead deleted"); void navigate({ to: "/app/leads", search: { view: "list" } }); },
    onError: (e) => toast.error(e.message),
  });

  if (lead.isError) return <ErrorNote error={lead.error} />;
  if (lead.isPending) return <div className="grid gap-4"><Skeleton className="h-10 w-72" /><Skeleton className="h-80" /></div>;
  const l = lead.data;
  const score = scoreLead({ ...l, budget_max: l.budget_max });
  const editable = can("leads", "edit");

  return (
    <>
      <Link to="/app/leads" search={{ view: "list" }} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Leads</Link>
      <div className="mb-6 grid gap-4 lg:flex lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold">{l.contact_name}</h1>
            <Pill tone={stageTone(l.stage)}>{labelOf(LEAD_STAGES, l.stage)}</Pill>
            <Pill tone={priorityTone(l.priority)}>{labelOf(PRIORITIES, l.priority)}</Pill>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{code("L", l.lead_number)} · {labelOf(LEAD_SOURCES, l.source)} · created {formatDate(l.created_at.slice(0, 10))}</p>
        </div>
        {editable && (
          <div className="flex flex-wrap gap-2">
            <div className="w-48"><NativeSelect value={l.stage} options={LEAD_STAGES} aria-label="Stage" onChange={(e) => {
              const st = LEAD_STAGES.find((x) => x.value === e.target.value);
              if (!st) return;
              if (st.value === "lost") setLosing(true); else if (st.value === "won") setConverting(true); else setStage.mutate({ stage: st.value });
            }} /></div>
            <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="size-4" /> Edit</Button>
            {!l.client_id && <Button size="sm" onClick={() => setConverting(true)}><Trophy className="size-4" /> Convert</Button>}
            {can("leads", "delete") && <Button size="icon" variant="ghost" aria-label="Delete lead" onClick={() => setDeleting(true)}><Trash2 className="size-4" /></Button>}
          </div>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-4">
          <Card title="Event requirements">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
              <Item label="Event" value={l.event_title} />
              <Item label="Category" value={l.event_category} />
              <Item label="Date" value={formatDate(l.event_date, "EEE, d MMM yyyy")} />
              <Item label="Location" value={l.event_location} />
              <Item label="Guests" value={l.guest_count?.toLocaleString("en-IN")} />
              <Item label="Budget" value={l.budget_min || l.budget_max ? `${l.budget_min ? formatMoney(l.budget_min) : "—"} – ${l.budget_max ? formatMoney(l.budget_max) : "—"}` : null} />
            </dl>
            {l.requirements && <p className="mt-5 whitespace-pre-wrap border-t pt-4 text-sm">{l.requirements}</p>}
            {l.stage === "lost" && l.lost_reason && <p className="mt-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">Lost reason: {l.lost_reason}</p>}
          </Card>

          <Card title="Activity">
            {editable && (
              <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; addActivity.mutate(new FormData(f), { onSuccess: () => f.reset() }); }} className="mb-6 grid gap-2.5">
                <Textarea name="body" rows={2} placeholder="Log a call, meeting outcome or note…" />
                <div className="grid gap-2 sm:grid-cols-[140px_minmax(0,1fr)_auto]">
                  <NativeSelect name="kind" defaultValue="note" options={KINDS} aria-label="Activity type" />
                  <Input name="follow_up" type="datetime-local" aria-label="Next follow-up (optional)" title="Next follow-up (optional)" />
                  <Button type="submit" size="sm" className="h-9" disabled={addActivity.isPending}>Log activity</Button>
                </div>
              </form>
            )}
            {acts.isPending ? <Skeleton className="h-24" /> : (acts.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No activity yet.</p> : (
              <ol className="relative grid gap-5 border-l pl-5">
                {acts.data?.map((a) => (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[25px] top-1 size-2.5 rounded-full border-2 border-card bg-champagne" />
                    <p className="text-xs text-muted-foreground"><span className="font-medium capitalize text-foreground">{a.kind.replace("_", " ")}</span>{a.actor?.full_name ? ` · ${a.actor.full_name}` : ""} · {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm">{a.body}</p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <Card title="Contact">
            <ul className="grid gap-3 text-sm">
              {l.company_name && <li className="flex items-center gap-2.5"><Users className="size-4 text-muted-foreground" />{l.company_name}</li>}
              {l.phone && <li className="flex items-center gap-2.5"><Phone className="size-4 text-muted-foreground" /><a href={`tel:${l.phone}`} className="hover:underline">{l.phone}</a></li>}
              {(l.whatsapp ?? l.phone) && <li className="flex items-center gap-2.5"><MessageCircle className="size-4 text-muted-foreground" /><a href={`https://wa.me/${(l.whatsapp ?? l.phone ?? "").replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="hover:underline">Open WhatsApp chat</a></li>}
              {l.email && <li className="flex min-w-0 items-center gap-2.5"><Mail className="size-4 shrink-0 text-muted-foreground" /><a href={`mailto:${l.email}`} className="truncate hover:underline">{l.email}</a></li>}
              {l.event_location && <li className="flex items-center gap-2.5"><MapPin className="size-4 text-muted-foreground" />{l.event_location}</li>}
            </ul>
          </Card>
          <Card title="Qualification">
            <div className="flex items-end justify-between">
              <div><p className="text-xs text-muted-foreground">Lead score</p><p className="font-display text-3xl font-semibold">{score}<span className="text-base text-muted-foreground">/100</span></p></div>
              <div className="text-right text-sm"><p className="text-xs text-muted-foreground">Owner</p><p>{l.assignee?.full_name ?? "Unassigned"}</p></div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-champagne" style={{ width: `${score}%` }} /></div>
            <div className="mt-4 flex items-center gap-2.5 border-t pt-4 text-sm">
              <CalendarClock className="size-4 text-muted-foreground" />
              {l.next_follow_up_at ? <>Follow up {formatDistanceToNow(new Date(l.next_follow_up_at), { addSuffix: true })}</> : <span className="text-muted-foreground">No follow-up scheduled</span>}
            </div>
          </Card>
          {l.client && (
            <Card title="Converted">
              <Link to="/app/clients/$clientId" params={{ clientId: l.client.id }} className="text-sm font-medium hover:underline">{l.client.full_name} →</Link>
            </Card>
          )}
        </div>
      </div>

      <Sheet open={editing} onOpenChange={setEditing}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader className="px-6 pt-6"><SheetTitle>Edit lead</SheetTitle></SheetHeader>
          <div className="px-6 pb-8"><LeadForm lead={l} onDone={() => { setEditing(false); void refresh(); }} /></div>
        </SheetContent>
      </Sheet>

      <LostDialog open={losing} onOpenChange={setLosing} onConfirm={(reason) => setStage.mutate({ stage: "lost", lost_reason: reason })} />
      <ConvertDialog open={converting} onOpenChange={setConverting} leadId={leadId} hasDate={!!l.event_date} onDone={async (clientId) => {
        setConverting(false);
        await logActivity(orgId, userId, "lead", leadId, "converted", `Lead converted: ${l.contact_name}`);
        await refresh();
        await qc.invalidateQueries({ queryKey: ["clients", orgId] });
        await qc.invalidateQueries({ queryKey: ["events", orgId] });
        void navigate({ to: "/app/clients/$clientId", params: { clientId } });
      }} />
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete this lead?</AlertDialogTitle><AlertDialogDescription>The lead and its activity history will be permanently removed.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => del.mutate()}>Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function Item({ label, value }: { label: string; value: string | null | undefined }) {
  return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 truncate text-sm">{value || "—"}</dd></div>;
}

function LostDialog({ open, onOpenChange, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; onConfirm: (r: string) => void }) {
  const [reason, setReason] = useState("");
  const REASONS = ["Budget too low", "Chose a competitor", "Date not available", "Event cancelled", "No response", "Other"];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Mark as lost</DialogTitle><DialogDescription>Recording why helps you improve conversions.</DialogDescription></DialogHeader>
        <div className="flex flex-wrap gap-2">{REASONS.map((r) => <Button key={r} type="button" size="sm" variant={reason === r ? "default" : "outline"} onClick={() => setReason(r)}>{r}</Button>)}</div>
        <DialogFooter><Button disabled={!reason} onClick={() => onConfirm(reason)}>Mark lost</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ConvertDialog({ open, onOpenChange, leadId, hasDate, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; leadId: string; hasDate: boolean; onDone: (clientId: string) => Promise<void> }) {
  const { orgId } = useOrg();
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [clientId, setClientId] = useState("");
  const [createEvent, setCreateEvent] = useState(true);
  const clients = useQuery({
    queryKey: ["clients", orgId, "options"],
    enabled: open,
    queryFn: async () => (await supabase.from("clients").select("id, full_name").eq("organization_id", orgId).order("full_name")).data ?? [],
  });
  const convert = useMutation({
    mutationFn: async () => {
      if (mode === "existing" && !clientId) throw new Error("Choose a client");
      const { data, error } = await supabase.rpc("convert_lead", { _lead: leadId, ...(mode === "existing" ? { _client: clientId } : {}), _create_event: createEvent && hasDate });
      if (error) throw error;
      return data;
    },
    onSuccess: (id) => { toast.success("Lead converted"); void onDone(id); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>Convert lead</DialogTitle><DialogDescription>Marks the lead as won and links it to a client.</DialogDescription></DialogHeader>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant={mode === "new" ? "default" : "outline"} onClick={() => setMode("new")}>Create new client</Button>
            <Button type="button" variant={mode === "existing" ? "default" : "outline"} onClick={() => setMode("existing")}>Use existing client</Button>
          </div>
          {mode === "existing" && <NativeSelect value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="Select a client" options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.full_name }))} aria-label="Client" />}
          <label className="flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm">
            <span>Create a confirmed event from this lead{!hasDate && <span className="block text-xs text-muted-foreground">Needs an event date on the lead</span>}</span>
            <Switch checked={createEvent && hasDate} disabled={!hasDate} onCheckedChange={setCreateEvent} />
          </label>
        </div>
        <DialogFooter><Button disabled={convert.isPending} onClick={() => convert.mutate()}>{convert.isPending ? "Converting…" : "Convert"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
