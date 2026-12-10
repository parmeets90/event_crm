import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IdCard, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { StaffForm } from "@/components/app/staff/StaffForm";
import { StaffAssignments } from "@/components/app/staff/StaffAssignments";
import { formatMoney } from "@/lib/format";
import { useOrg } from "@/lib/org";
import type { StaffMember } from "@/lib/staff";

export const Route = createFileRoute("/_authenticated/app/staff")({
  head: () => ({ meta: [
    { title: "Staff & Teams · EventFlow" },
    { name: "description", content: "Your crew, freelancers and who is working on which event." },
    { property: "og:title", content: "Staff & Teams · EventFlow" },
    { property: "og:description", content: "Keep your staff directory and event assignments in one place." },
  ] }),
  component: StaffPage,
});

function StaffPage() {
  const { orgId, can, currency } = useOrg();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [deleting, setDeleting] = useState<StaffMember | null>(null);
  const [search, setSearch] = useState("");
  const [team, setTeam] = useState("");
  const allowed = can("staff", "view");
  const staff = useQuery({
    queryKey: ["staff_members", orgId, "directory"],
    queryFn: async () => {
      const { data, error } = await supabase.from("staff_members").select("*").eq("organization_id", orgId).order("full_name");
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("staff_members").delete().eq("id", id).eq("organization_id", orgId).select("id").single();
      if (error) throw new Error(error.code === "23503" ? "This person has event assignments. Mark them inactive instead." : error.message);
    },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["staff_members", orgId] }); toast.success("Staff member removed"); },
    onError: (error) => { setDeleting(null); toast.error(error.message); },
  });
  const all = staff.data ?? [];
  const teams = [...new Set(all.map((s) => s.team).filter((t): t is string => Boolean(t)))].toSorted();
  const rows = all.filter((s) => (team === "" || s.team === team) && `${s.full_name} ${s.designation ?? ""} ${s.phone ?? ""} ${s.skills.join(" ")}`.toLowerCase().includes(search.toLowerCase()));
  return <>
    <PageHeader title="Staff & Teams" subtitle="Your crew and freelancers, and who works on which event." />
    {!allowed ? <p className="text-sm text-muted-foreground">Your role does not have access to staff.</p> : <div className="grid gap-10">
      <section className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Input className="w-full sm:max-w-xs" aria-label="Search staff" placeholder="Search name, role or skill" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="w-48"><NativeSelect aria-label="Filter team" value={team} placeholder="All teams" options={teams.map((t) => ({ value: t, label: t }))} onChange={(e) => setTeam(e.target.value)} /></div>
          {can("staff", "create") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Add staff</Button>}
        </div>
        {staff.isError ? <ErrorNote error={staff.error} /> : staff.isPending ? <Skeleton className="h-40" /> : all.length === 0 ? <EmptyState icon={IdCard} title="No staff yet" body="Add the coordinators, crew and freelancers who run your events." /> : rows.length === 0 ? <p className="py-8 text-center text-sm text-muted-foreground">No matching staff.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Name</th><th className="font-medium">Team</th><th className="font-medium">Contact</th><th className="font-medium">Skills</th><th className="text-right font-medium">Day rate</th><th /></tr></thead><tbody className="divide-y">{rows.map((s) => <tr key={s.id}>
          <td className="py-4"><p className="font-medium">{s.full_name}</p><p className="text-xs text-muted-foreground">{[s.designation, s.employment_type === "freelancer" ? "Freelancer" : "Employee"].filter(Boolean).join(" · ")}</p>{!s.is_active && <Pill>Inactive</Pill>}</td>
          <td>{s.team ?? "—"}</td>
          <td className="text-xs">{[s.phone, s.email].filter(Boolean).join(" · ") || "—"}</td>
          <td><div className="flex flex-wrap gap-1">{s.skills.length ? s.skills.map((k) => <Pill key={k}>{k}</Pill>) : "—"}</div></td>
          <td className="text-right">{s.day_rate > 0 ? formatMoney(s.day_rate, currency) : "—"}</td>
          <td><div className="flex justify-end">{can("staff", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit staff ${s.full_name}`} onClick={() => { setEditing(s); setOpen(true); }}><Pencil className="size-4" /></Button>}{can("staff", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete staff ${s.full_name}`} onClick={() => setDeleting(s)}><Trash2 className="size-4" /></Button>}</div></td>
        </tr>)}</tbody></table></div>}
      </section>
      <section className="grid gap-3"><h2 className="text-base font-semibold">Event assignments</h2><StaffAssignments /></section>
    </div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit staff member" : "Add staff member"}</DialogTitle><DialogDescription>Staff here don't need an app login. Invite team members separately to give them access.</DialogDescription></DialogHeader>{open && <StaffForm member={editing} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.full_name}?</AlertDialogTitle><AlertDialogDescription>People with event assignments can't be removed; mark them inactive instead.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </>;
}
