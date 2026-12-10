import type { FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, num, str } from "@/components/app/forms/FormField";
import { NativeSelect } from "@/components/app/NativeSelect";
import { fdText } from "@/lib/form-data";
import { useOrg } from "@/lib/org";
import { EMPLOYMENT_TYPES, parseSkills, type StaffMember } from "@/lib/staff";

export function StaffForm({ member, onDone }: { member: StaffMember | null; onDone: () => void }) {
  const { orgId } = useOrg();
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const full_name = fdText(fd, "full_name").trim();
      if (!full_name) throw new Error("Enter the person's name.");
      const values = { full_name, designation: str(fd, "designation"), team: str(fd, "team"), employment_type: fdText(fd, "employment_type"), phone: str(fd, "phone"), email: str(fd, "email"), day_rate: num(fd, "day_rate") ?? 0, skills: parseSkills(fdText(fd, "skills")), notes: str(fd, "notes"), is_active: fdText(fd, "active") !== "inactive" };
      const result = member
        ? await supabase.from("staff_members").update(values).eq("id", member.id).eq("organization_id", orgId).select("id").single()
        : await supabase.from("staff_members").insert({ ...values, organization_id: orgId }).select("id").single();
      if (result.error) throw result.error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["staff_members", orgId] }); toast.success(member ? "Staff member updated" : "Staff member added"); onDone(); },
    onError: (error) => toast.error(error.message),
  });
  return <form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
    <FormField label="Full name" htmlFor="staff-name"><Input id="staff-name" name="full_name" required defaultValue={member?.full_name ?? ""} /></FormField>
    <div className="grid grid-cols-2 gap-3"><FormField label="Designation" htmlFor="staff-designation"><Input id="staff-designation" name="designation" placeholder="e.g. Floor manager" defaultValue={member?.designation ?? ""} /></FormField><FormField label="Team" htmlFor="staff-team"><Input id="staff-team" name="team" placeholder="e.g. Production" defaultValue={member?.team ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Type"><NativeSelect aria-label="Employment type" name="employment_type" options={EMPLOYMENT_TYPES} defaultValue={member?.employment_type ?? "employee"} /></FormField><FormField label="Day rate" htmlFor="staff-rate"><Input id="staff-rate" name="day_rate" type="number" min="0" step="0.01" defaultValue={member?.day_rate ?? ""} /></FormField></div>
    <div className="grid grid-cols-2 gap-3"><FormField label="Phone" htmlFor="staff-phone"><Input id="staff-phone" name="phone" type="tel" defaultValue={member?.phone ?? ""} /></FormField><FormField label="Email" htmlFor="staff-email"><Input id="staff-email" name="email" type="email" defaultValue={member?.email ?? ""} /></FormField></div>
    <FormField label="Skills" htmlFor="staff-skills" hint="Separate with commas"><Input id="staff-skills" name="skills" placeholder="Anchoring, sound, guest handling" defaultValue={member?.skills.join(", ") ?? ""} /></FormField>
    <FormField label="Status"><NativeSelect aria-label="Staff status" name="active" options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} defaultValue={member && !member.is_active ? "inactive" : "active"} /></FormField>
    <FormField label="Notes" htmlFor="staff-notes"><Textarea id="staff-notes" name="notes" rows={2} defaultValue={member?.notes ?? ""} /></FormField>
    <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : member ? "Save staff member" : "Add staff member"}</Button></div>
  </form>;
}
