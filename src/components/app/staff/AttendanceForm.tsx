import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import { ATTENDANCE_STATUSES, type StaffShift } from "@/lib/staff";

export function AttendanceForm({ shift, onDone }: { shift: StaffShift; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const [status, setStatus] = useState(shift.attendance);
  const timed = status === "present" || status === "late";
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const check_in = timed ? fdText(fd, "check_in") || null : null;
      const check_out = timed ? fdText(fd, "check_out") || null : null;
      if (check_out && !check_in) throw new Error("Enter the check-in time before check-out.");
      const { error } = await supabase.from("staff_shifts").update({ attendance: status, check_in, check_out }).eq("id", shift.id).eq("organization_id", orgId).select("id").single();
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["staff_shifts", orgId] }); toast.success("Attendance saved"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Attendance"><NativeSelect aria-label="Attendance status" value={status} options={ATTENDANCE_STATUSES} onChange={(e) => setStatus(e.target.value)} /></FormField>
    {timed && <div className="grid grid-cols-2 gap-3"><FormField label="Checked in" htmlFor="att-in"><Input id="att-in" name="check_in" type="time" defaultValue={shift.check_in?.slice(0, 5) ?? shift.start_time.slice(0, 5)} /></FormField><FormField label="Checked out" htmlFor="att-out"><Input id="att-out" name="check_out" type="time" defaultValue={shift.check_out?.slice(0, 5) ?? ""} /></FormField></div>}
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save attendance"}</Button></div>
  </form>;
}
