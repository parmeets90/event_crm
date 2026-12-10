import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarRange, ClipboardCheck, Pencil, Plus, Trash2 } from "lucide-react";
import { addDays, format, parseISO } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, Pill, type Tone } from "@/components/app/ui";
import { ShiftForm } from "@/components/app/staff/ShiftForm";
import { AttendanceForm } from "@/components/app/staff/AttendanceForm";
import { formatDate } from "@/lib/format";
import { useOrg } from "@/lib/org";
import { useToday } from "@/lib/use-today";
import { attendanceLabel, clock, formatHours, minutesBetween, workedMinutes, type StaffShift } from "@/lib/staff";

type ShiftRow = StaffShift & { staff: { full_name: string } | null; event: { name: string } | null };
const TONE: Record<string, Tone> = { scheduled: "neutral", present: "success", late: "warning", absent: "danger" };

/** "shifts" lists a week from the chosen date for planning; "attendance" lists one day for marking. */
export function ShiftTable({ mode }: { mode: "shifts" | "attendance" }) {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const today = useToday();
  const [picked, setPicked] = useState("");
  const from = picked || today;
  const to = mode === "shifts" ? format(addDays(parseISO(from), 6), "yyyy-MM-dd") : from;
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<StaffShift | null>(null);
  const [marking, setMarking] = useState<ShiftRow | null>(null);
  const [deleting, setDeleting] = useState<StaffShift | null>(null);
  const allowed = can("staff", "view");
  const shifts = useQuery({
    queryKey: ["staff_shifts", orgId, from, to],
    queryFn: async () => {
      const { data, error } = await supabase.from("staff_shifts").select("*, staff:staff_members(full_name), event:events(name)").eq("organization_id", orgId).gte("shift_date", from).lte("shift_date", to).order("shift_date").order("start_time");
      if (error) throw error;
      return data ?? [];
    },
    enabled: allowed,
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("staff_shifts").delete().eq("id", id).eq("organization_id", orgId).select("id").single(); if (error) throw error; },
    onSuccess: async () => { setDeleting(null); await qc.invalidateQueries({ queryKey: ["staff_shifts", orgId] }); toast.success("Shift removed"); },
    onError: (error) => toast.error(error.message),
  });
  if (!allowed) return <p className="text-sm text-muted-foreground">Your role does not have access to staff.</p>;
  const rows = shifts.data ?? [];
  const count = (s: string) => rows.filter((r) => r.attendance === s).length;
  return <section className="grid gap-4">
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2 text-sm text-muted-foreground">{mode === "shifts" ? "Week from" : "Date"}<Input className="w-44" type="date" aria-label={mode === "shifts" ? "Week starting" : "Attendance date"} value={from} onChange={(e) => setPicked(e.target.value)} /></label>
      {mode === "attendance" && rows.length > 0 && <p className="text-sm text-muted-foreground">{count("present")} present · {count("late")} late · {count("absent")} absent · {count("scheduled")} not marked</p>}
      {mode === "shifts" && can("staff", "create") && <Button className="sm:ml-auto" onClick={() => { setEditing(null); setOpen(true); }}><Plus className="size-4" /> Add shift</Button>}
    </div>
    {shifts.isError ? <ErrorNote error={shifts.error} /> : shifts.isPending ? <Skeleton className="h-40" /> : rows.length === 0 ? <EmptyState icon={mode === "shifts" ? CalendarRange : ClipboardCheck} title={mode === "shifts" ? "No shifts this week" : "No shifts on this date"} body={mode === "shifts" ? "Plan who works when, for events or regular duty." : "Add shifts first; attendance is marked against them."} /> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-3 font-medium">Person / duty</th>{mode === "shifts" && <th className="font-medium">Date</th>}<th className="font-medium">Shift</th><th className="font-medium">Event</th><th className="font-medium">Attendance</th>{mode === "attendance" && <th className="font-medium">In / out</th>}<th /></tr></thead><tbody className="divide-y">{rows.map((s) => {
      const worked = workedMinutes(s);
      return <tr key={s.id}>
        <td className="py-4"><p className="font-medium">{s.staff?.full_name ?? "Staff"}</p>{s.role && <p className="text-xs text-muted-foreground">{s.role}</p>}</td>
        {mode === "shifts" && <td>{formatDate(s.shift_date, "EEE, d MMM")}</td>}
        <td>{clock(s.start_time)}–{clock(s.end_time)} <span className="text-xs text-muted-foreground">({formatHours(minutesBetween(s.start_time, s.end_time))})</span></td>
        <td>{s.event_id ? <Link className="hover:underline" to="/app/events/$eventId" params={{ eventId: s.event_id }}>{s.event?.name ?? "Event"}</Link> : "—"}</td>
        <td><Pill tone={TONE[s.attendance] ?? "neutral"}>{attendanceLabel(s.attendance)}</Pill></td>
        {mode === "attendance" && <td>{clock(s.check_in)} / {clock(s.check_out)}{worked !== null && <p className="text-xs text-muted-foreground">Worked {formatHours(worked)}</p>}</td>}
        <td><div className="flex justify-end">
          {mode === "attendance" && can("staff", "edit") && <Button size="sm" variant="outline" aria-label={`Mark attendance for ${s.staff?.full_name ?? "staff"}`} onClick={() => setMarking(s)}>Mark</Button>}
          {mode === "shifts" && can("staff", "edit") && <Button size="icon" variant="ghost" aria-label={`Edit shift for ${s.staff?.full_name ?? "staff"}`} onClick={() => { setEditing(s); setOpen(true); }}><Pencil className="size-4" /></Button>}
          {mode === "shifts" && can("staff", "delete") && <Button size="icon" variant="ghost" aria-label={`Delete shift for ${s.staff?.full_name ?? "staff"}`} onClick={() => setDeleting(s)}><Trash2 className="size-4" /></Button>}
        </div></td>
      </tr>;
    })}</tbody></table></div>}
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit shift" : "Add shift"}</DialogTitle><DialogDescription>Nothing is sent to the staff member from here.</DialogDescription></DialogHeader>{open && <ShiftForm shift={editing} defaultDate={from} onDone={() => setOpen(false)} />}</DialogContent></Dialog>
    <Dialog open={marking !== null} onOpenChange={(v) => !v && setMarking(null)}><DialogContent><DialogHeader><DialogTitle>Attendance · {marking?.staff?.full_name}</DialogTitle><DialogDescription>Recorded by your team; there's no self check-in.</DialogDescription></DialogHeader>{marking && <AttendanceForm shift={marking} onDone={() => setMarking(null)} />}</DialogContent></Dialog>
    <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove this shift?</AlertDialogTitle><AlertDialogDescription>The shift and any attendance recorded on it will be permanently removed.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
