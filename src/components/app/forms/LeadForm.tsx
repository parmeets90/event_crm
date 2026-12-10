import { fdText } from "@/lib/form-data";
import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/app/NativeSelect";
import { EVENT_CATEGORIES, LEAD_SOURCES, LEAD_STAGES, PRIORITIES, type LeadPriority, type LeadStage } from "@/lib/constants";
import { logActivity, useMembers, useOrg } from "@/lib/org";
import { FormField, num, str } from "./FormField";

const schema = z.object({
  contact_name: z.string().min(2, "Contact name is required").max(120),
  email: z.string().email("Invalid email").nullable(),
  phone: z.string().regex(/^[+\d\s-]{7,16}$/, "Invalid phone number").nullable(),
});

export function LeadForm({ lead, onDone }: { lead?: Tables<"leads">; onDone: (id: string) => void }) {
  const { orgId, userId } = useOrg();
  const members = useMembers();
  const qc = useQueryClient();
  const [dupes, setDupes] = useState<string[] | null>(null);

  const save = useMutation({
    mutationFn: async ({ fd, force }: { fd: FormData; force: boolean }) => {
      const base = schema.safeParse({ contact_name: str(fd, "contact_name") ?? "", email: str(fd, "email"), phone: str(fd, "phone") });
      if (!base.success) throw new Error(base.error.issues[0]?.message ?? "Invalid input");
      const stage = LEAD_STAGES.find((s) => s.value === fd.get("stage"))?.value ?? "new";
      const priority = PRIORITIES.find((s) => s.value === fd.get("priority"))?.value ?? "medium";
      const row = {
        contact_name: base.data.contact_name, email: base.data.email, phone: base.data.phone,
        company_name: str(fd, "company_name"), whatsapp: str(fd, "whatsapp"),
        event_category: str(fd, "event_category"), event_title: str(fd, "event_title"), event_date: str(fd, "event_date"),
        event_location: str(fd, "event_location"), guest_count: num(fd, "guest_count"),
        budget_min: num(fd, "budget_min"), budget_max: num(fd, "budget_max"),
        source: str(fd, "source") ?? "manual", assigned_to: str(fd, "assigned_to"),
        priority: priority satisfies LeadPriority, stage: stage satisfies LeadStage,
        requirements: str(fd, "requirements"),
        next_follow_up_at: str(fd, "next_follow_up_at") ? new Date(fdText(fd, "next_follow_up_at")).toISOString() : null,
      };
      if (row.budget_min !== null && row.budget_max !== null && row.budget_min > row.budget_max) throw new Error("Minimum budget is above maximum");
      if (lead) {
        const { error } = await supabase.from("leads").update(row).eq("id", lead.id);
        if (error) throw error;
        return { id: lead.id, dup: null };
      }
      if (!force && (row.email || row.phone)) {
        const ors = [row.email && `email.eq.${row.email}`, row.phone && `phone.eq.${row.phone}`].filter(Boolean).join(",");
        const { data } = await supabase.from("leads").select("lead_number, contact_name").eq("organization_id", orgId).or(ors).limit(5);
        if (data && data.length > 0) return { id: null, dup: data.map((d) => `L-${String(d.lead_number).padStart(4, "0")} · ${d.contact_name}`) };
      }
      const { data, error } = await supabase.from("leads").insert({ ...row, organization_id: orgId, created_by: userId, lead_number: 0 }).select("id").single();
      if (error) throw error;
      await logActivity(orgId, userId, "lead", data.id, "created", `New lead: ${row.contact_name}`);
      return { id: data.id, dup: null };
    },
    onSuccess: async (r) => {
      if (r.dup) return setDupes(r.dup);
      await qc.invalidateQueries({ queryKey: ["leads", orgId] });
      if (lead) await qc.invalidateQueries({ queryKey: ["lead", lead.id] });
      await qc.invalidateQueries({ queryKey: ["dashboard", orgId] });
      toast.success(lead ? "Lead updated" : "Lead created");
      if (r.id) onDone(r.id);
    },
    onError: (e) => toast.error(e.message),
  });

  function onSubmit(e: FormEvent<HTMLFormElement>, force = false) {
    e.preventDefault();
    save.mutate({ fd: new FormData(e.currentTarget), force });
  }

  const d = lead;
  return (
    <form onSubmit={(e) => onSubmit(e, dupes !== null)} className="grid gap-5">
      <section className="grid gap-4 sm:grid-cols-2">
        <FormField label="Contact name *"><Input name="contact_name" defaultValue={d?.contact_name ?? ""} required /></FormField>
        <FormField label="Company"><Input name="company_name" defaultValue={d?.company_name ?? ""} /></FormField>
        <FormField label="Phone"><Input name="phone" type="tel" defaultValue={d?.phone ?? ""} /></FormField>
        <FormField label="WhatsApp"><Input name="whatsapp" type="tel" defaultValue={d?.whatsapp ?? ""} /></FormField>
        <FormField label="Email" className="sm:col-span-2"><Input name="email" type="email" defaultValue={d?.email ?? ""} /></FormField>
      </section>
      <section className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <FormField label="Event title"><Input name="event_title" defaultValue={d?.event_title ?? ""} placeholder="e.g. Sharma–Kapoor wedding" /></FormField>
        <FormField label="Event category"><NativeSelect name="event_category" defaultValue={d?.event_category ?? ""} placeholder="Select" options={EVENT_CATEGORIES.map((c) => ({ value: c, label: c }))} /></FormField>
        <FormField label="Event date"><Input name="event_date" type="date" defaultValue={d?.event_date ?? ""} /></FormField>
        <FormField label="Location"><Input name="event_location" defaultValue={d?.event_location ?? ""} /></FormField>
        <FormField label="Expected guests"><Input name="guest_count" type="number" min={0} defaultValue={d?.guest_count ?? ""} /></FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Budget from (₹)"><Input name="budget_min" type="number" min={0} defaultValue={d?.budget_min ?? ""} /></FormField>
          <FormField label="Budget to (₹)"><Input name="budget_max" type="number" min={0} defaultValue={d?.budget_max ?? ""} /></FormField>
        </div>
      </section>
      <section className="grid gap-4 border-t pt-5 sm:grid-cols-2">
        <FormField label="Source"><NativeSelect name="source" defaultValue={d?.source ?? "manual"} options={LEAD_SOURCES} /></FormField>
        <FormField label="Assigned to"><NativeSelect name="assigned_to" defaultValue={d?.assigned_to ?? ""} placeholder="Unassigned" options={(members.data ?? []).map((m) => ({ value: m.user_id, label: m.profiles?.full_name ?? "Member" }))} /></FormField>
        <FormField label="Stage"><NativeSelect name="stage" defaultValue={d?.stage ?? "new"} options={LEAD_STAGES} /></FormField>
        <FormField label="Priority"><NativeSelect name="priority" defaultValue={d?.priority ?? "medium"} options={PRIORITIES} /></FormField>
        <FormField label="Next follow-up" className="sm:col-span-2"><Input name="next_follow_up_at" type="datetime-local" defaultValue={d?.next_follow_up_at ? d.next_follow_up_at.slice(0, 16) : ""} /></FormField>
        <FormField label="Requirements" className="sm:col-span-2"><Textarea name="requirements" rows={3} defaultValue={d?.requirements ?? ""} /></FormField>
      </section>
      {dupes && (
        <div className="rounded-lg border border-warning/40 bg-warning-soft px-4 py-3 text-sm">
          <p className="font-medium">Possible duplicate</p>
          <p className="mt-1 text-muted-foreground">Leads with the same phone or email already exist: {dupes.join(", ")}. Save again to create it anyway.</p>
        </div>
      )}
      <div className="flex justify-end gap-2 border-t pt-4">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : dupes ? "Create anyway" : lead ? "Save changes" : "Create lead"}</Button>
      </div>
    </form>
  );
}
