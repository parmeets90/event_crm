import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { formatMoney } from "@/lib/format";
import { logActivity, useOrg } from "@/lib/org";
import { ASSIGNMENT_STATUSES, assignmentDays, type StaffAssignment } from "@/lib/staff";

export function AssignmentForm({ assignment, fixedEventId, onDone }: { assignment: StaffAssignment | null; fixedEventId?: string; onDone: () => void }) {
  const { orgId, userId, currency } = useOrg();
  const qc = useQueryClient();
  const [eventId, setEventId] = useState(assignment?.event_id ?? fixedEventId ?? "");
  const [staffId, setStaffId] = useState(assignment?.staff_id ?? "");
  const [start, setStart] = useState(assignment?.start_date ?? "");
  const [end, setEnd] = useState(assignment?.end_date ?? "");
  const options = useQuery({
    queryKey: ["staff_members", orgId, "assignment-options"],
    queryFn: async () => {
      const [s, e] = await Promise.all([
        supabase.from("staff_members").select("id, full_name, is_active, day_rate").eq("organization_id", orgId).order("full_name"),
        supabase.from("events").select("id, name, start_date, end_date").eq("organization_id", orgId).order("start_date", { ascending: false }),
      ]);
      if (s.error) throw s.error;
      if (e.error) throw e.error;
      return { staff: s.data ?? [], events: e.data ?? [] };
    },
  });
  const events = options.data?.events ?? [];
  const staff = (options.data?.staff ?? []).filter((s) => s.is_active || s.id === assignment?.staff_id);
  const event = events.find((e) => e.id === eventId);
  const startValue = start || event?.start_date || "", endValue = end || event?.end_date || "";
  const rate = staff.find((s) => s.id === staffId)?.day_rate ?? 0;
  const days = startValue && endValue ? assignmentDays(startValue, endValue) : 0;
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const role = fdText(fd, "role").trim();
      if (!staffId) throw new Error("Choose a staff member.");
      if (!eventId) throw new Error("Choose an event.");
      if (!role) throw new Error("Enter their role on this event.");
      if (!startValue || !endValue) throw new Error("Enter the working dates.");
      if (endValue < startValue) throw new Error("End date must be on or after the start date.");
      const values = { staff_id: staffId, event_id: eventId, role, start_date: startValue, end_date: endValue, amount: num(fd, "amount") ?? rate * days, status: fdText(fd, "status"), notes: str(fd, "notes") };
      const result = assignment
        ? await supabase.from("staff_assignments").update(values).eq("id", assignment.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("staff_assignments").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
      await logActivity(orgId, userId, "event", eventId, assignment ? "staff_assignment_updated" : "staff_assigned", `${assignment ? "Updated" : "Assigned"} staff: ${role}`);
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["staff_assignments", orgId] }); await qc.invalidateQueries({ queryKey: ["activity", orgId] }); toast.success(assignment ? "Assignment updated" : "Staff assigned"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Staff member"><NativeSelect aria-label="Assignment staff member" value={staffId} placeholder={staff.length ? "Choose a person" : "Add staff first"} options={staff.map((s) => ({ value: s.id, label: s.full_name }))} onChange={(e) => setStaffId(e.target.value)} /></FormField>
    {!fixedEventId && <FormField label="Event"><NativeSelect aria-label="Assignment event" value={eventId} placeholder="Choose an event" options={events.map((e) => ({ value: e.id, label: e.name }))} onChange={(e) => setEventId(e.target.value)} /></FormField>}
    <FormField label="Role on this event" htmlFor="assignment-role"><Input id="assignment-role" name="role" required placeholder="e.g. Stage manager" defaultValue={assignment?.role ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="From" htmlFor="assignment-start"><Input id="assignment-start" type="date" value={startValue} onChange={(e) => setStart(e.target.value)} /></FormField><FormField label="To" htmlFor="assignment-end"><Input id="assignment-end" type="date" value={endValue} onChange={(e) => setEnd(e.target.value)} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Agreed pay" htmlFor="assignment-amount" {...(rate > 0 && days > 0 ? { hint: `Blank uses day rate: ${days} × ${formatMoney(rate, currency)}` } : {})}><Input id="assignment-amount" name="amount" type="number" min="0" step="0.01" defaultValue={assignment?.amount ?? ""} /></FormField><FormField label="Status"><NativeSelect aria-label="Assignment status" name="status" options={ASSIGNMENT_STATUSES} defaultValue={assignment?.status ?? "planned"} /></FormField></div>
    <FormField label="Notes" htmlFor="assignment-notes"><Textarea id="assignment-notes" name="notes" rows={2} defaultValue={assignment?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : assignment ? "Save assignment" : "Assign"}</Button></div>
  </form>;
}
