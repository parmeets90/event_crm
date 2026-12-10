import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IdCard, Pencil, Plus, Trash2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, Pill, type Tone } from "@/components/app/ui";
import { AssignmentForm } from "@/components/app/staff/AssignmentForm";
import { useOrg } from "@/lib/org";
import { formatDate, formatMoney } from "@/lib/format";
import { assignmentStatusLabel, assignmentTotals, assignmentsClash, type StaffAssignment } from "@/lib/staff";

const TONE: Record<string, Tone> = { planned: "warning", confirmed: "success", completed: "neutral", cancelled: "danger" };

export function StaffAssignments({ eventId }: { eventId?: string }) {
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffAssignment | null>(null);
  const [deleting, setDeleting] = useState<StaffAssignment | null>(null);
  const allowed = can("staff", "view");
  const assignments = useQuery({
    queryKey: ["staff_assignments", orgId],
    queryFn: async () => {
      const { data, error } = await supabase.from("staff_assignments").select("*, staff:staff_members(full_name), event:events(name)").eq("organization_id", orgId).order("start_date");
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("staff_assignments").delete().eq("id", id).eq("organization_id", orgId).select("id").single(); if (error) throw error; },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["staff_assignments", orgId] }); toast.success("Assignment removed"); },
    onError: (error) => toast.error(error.message),
  });
  if (!allowed) return <p className="text-sm text-muted-foreground">Your role does not have access to staff.</p>;
  const all = assignments.data ?? [];
  const rows = eventId ? all.filter((a) => a.event_id === eventId) : all;
  const clash = (a: StaffAssignment) => all.some((o) => o.id !== a.id && assignmentsClash(o, a));
  const totals = assignmentTotals(rows);
  return <section className="grid gap-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex">
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm"><p><span className="text-muted-foreground">Confirmed pay </span><span className="font-semibold">{formatMoney(totals.committed, currency)}</span></p><p><span className="text-muted-foreground">Planned </span><span className="font-semibold">{formatMoney(totals.planned, currency)}</span></p></div>
      {can("staff", "create") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Assign staff</Button>}
    </div>
    {assignments.isError ? <ErrorNote error={assignments.error} /> : assignments.isPending ? <Skeleton className="h-40" /> : rows.length === 0 ? <EmptyState icon={IdCard} title="No staff assigned" body="People working on events, with their roles and dates, will appear here." /> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Person / role</th>{!eventId && <th className="font-medium">Event</th>}<th className="font-medium">Dates</th><th className="font-medium">Status</th><th className="text-right font-medium">Pay</th><th /></tr></thead><tbody className="divide-y">{rows.map((a) => <tr key={a.id}>
      <td className="py-4"><p className="font-medium">{a.staff?.full_name ?? "Staff"}</p><p className="text-xs text-muted-foreground">{a.role}</p>{clash(a) && <p className="mt-1 flex items-center gap-1 text-xs text-warning"><TriangleAlert className="size-3" /> Also assigned elsewhere on these dates</p>}</td>
      {!eventId && <td><Link className="hover:underline" to="/app/events/$eventId" params={{ eventId: a.event_id }}>{a.event?.name ?? "Event"}</Link></td>}
      <td>{formatDate(a.start_date)}{a.end_date !== a.start_date ? ` – ${formatDate(a.end_date)}` : ""}</td>
      <td><Pill tone={TONE[a.status] ?? "neutral"}>{assignmentStatusLabel(a.status)}</Pill></td>
      <td className="text-right font-medium">{formatMoney(a.amount, currency)}</td>
      <td><div className="flex justify-end">{can("staff", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit assignment ${a.role}`} onClick={() => { setEditing(a); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("staff", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete assignment ${a.role}`} onClick={() => setDeleting(a)}><Trash2 className="size-4" /></Button>}</div></td>
    </tr>)}</tbody></table></div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit assignment" : "Assign staff"}</DialogTitle><DialogDescription>Record who works on the event. Nothing is sent to them from here.</DialogDescription></DialogHeader>{open && <AssignmentForm assignment={editing} {...(eventId ? { fixedEventId: eventId } : {})} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this assignment?</AlertDialogTitle><AlertDialogDescription>“{deleting?.role}” will be permanently removed.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
