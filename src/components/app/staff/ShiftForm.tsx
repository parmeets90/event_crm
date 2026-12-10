import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import type { StaffShift } from "@/lib/staff";

export function ShiftForm({ shift, defaultDate, onDone }: { shift: StaffShift | null; defaultDate: string; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [staffId, setStaffId] = useState(shift?.staff_id ?? "");
  const [eventId, setEventId] = useState(shift?.event_id ?? "");
  const options = useQuery({
    queryKey: ["staff_members", orgId, "shift-options"],
    queryFn: async () => {
      const [s, e] = await Promise.all([
        supabase.from("staff_members").select("id, full_name, is_active").eq("organization_id", orgId).order("full_name"),
        supabase.from("events").select("id, name").eq("organization_id", orgId).order("start_date", { ascending: false }),
      ]);
      if (s.error) throw s.error;
      if (e.error) throw e.error;
      return { staff: s.data ?? [], events: e.data ?? [] };
    },
  });
  const staff = (options.data?.staff ?? []).filter((s) => s.is_active || s.id === shift?.staff_id);
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      if (!staffId) throw new Error("Choose a staff member.");
      const shift_date = fdText(fd, "shift_date"), start_time = fdText(fd, "start_time"), end_time = fdText(fd, "end_time");
      if (!shift_date || !start_time || !end_time) throw new Error("Enter the date, start and end time.");
      if (start_time === end_time) throw new Error("Start and end time can't be the same.");
      const values = { staff_id: staffId, event_id: eventId || null, shift_date, start_time, end_time, role: str(fd, "role"), notes: str(fd, "notes") };
      const result = shift
        ? await supabase.from("staff_shifts").update(values).eq("id", shift.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("staff_shifts").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["staff_shifts", orgId] }); toast.success(shift ? "Shift updated" : "Shift added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Staff member"><NativeSelect aria-label="Shift staff member" value={staffId} placeholder={staff.length ? "Choose a person" : "Add staff first"} options={staff.map((s) => ({ value: s.id, label: s.full_name }))} onChange={(e) => setStaffId(e.target.value)} /></FormField>
    <FormField label="Event (optional)"><NativeSelect aria-label="Shift event" value={eventId} placeholder="No event — office or warehouse" options={(options.data?.events ?? []).map((e) => ({ value: e.id, label: e.name }))} onChange={(e) => setEventId(e.target.value)} /></FormField>
    <FormField label="Date" htmlFor="shift-date"><Input id="shift-date" name="shift_date" type="date" required defaultValue={shift?.shift_date ?? defaultDate} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Starts" htmlFor="shift-start"><Input id="shift-start" name="start_time" type="time" required defaultValue={shift?.start_time.slice(0, 5) ?? ""} /></FormField><FormField label="Ends" htmlFor="shift-end" hint="Earlier than start = ends next day"><Input id="shift-end" name="end_time" type="time" required defaultValue={shift?.end_time.slice(0, 5) ?? ""} /></FormField></div>
    <FormField label="Duty" htmlFor="shift-role"><Input id="shift-role" name="role" placeholder="e.g. Guest registration desk" defaultValue={shift?.role ?? ""} /></FormField>
    <FormField label="Notes" htmlFor="shift-notes"><Textarea id="shift-notes" name="notes" rows={2} defaultValue={shift?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : shift ? "Save shift" : "Add shift"}</Button></div>
  </form>;
}
