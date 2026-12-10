import { type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/app/NativeSelect";
import { EVENT_CATEGORIES, EVENT_STATUSES } from "@/lib/constants";
import { logActivity, useMembers, useOrg } from "@/lib/org";
import { FormField, num, str } from "./FormField";

export function EventForm({ event, onDone }: { event?: Tables<"events">; onDone: (id: string) => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const members = useMembers();
  const clients = useQuery({
    queryKey: ["clients", orgId, "options"],
    queryFn: async () => (await supabase.from("clients").select("id, full_name").eq("organization_id", orgId).order("full_name")).data ?? [],
  });
  const branches = useQuery({
    queryKey: ["branches", orgId],
    queryFn: async () => (await supabase.from("branches").select("id, name").eq("organization_id", orgId).order("name")).data ?? [],
  });

  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = str(fd, "name");
      const start = str(fd, "start_date");
      const end = str(fd, "end_date") ?? start;
      if (!name) throw new Error("Event name is required");
      if (!start || !end) throw new Error("Start date is required");
      if (end < start) throw new Error("End date must be on or after the start date");
      const status = EVENT_STATUSES.find((s) => s.value === fd.get("status"))?.value ?? "planning";
      const row = {
        name, start_date: start, end_date: end, status,
        client_id: str(fd, "client_id"), category: str(fd, "category"), branch_id: str(fd, "branch_id"), manager_id: str(fd, "manager_id"),
        venue: str(fd, "venue"), location: str(fd, "location"), guest_count: num(fd, "guest_count"),
        estimated_revenue: num(fd, "estimated_revenue") ?? 0, budget: num(fd, "budget") ?? 0,
        estimated_expenses: num(fd, "estimated_expenses") ?? 0, actual_expenses: num(fd, "actual_expenses") ?? 0,
        description: str(fd, "description"),
      };
      if (event) {
        const { error } = await supabase.from("events").update(row).eq("id", event.id);
        if (error) throw error;
        await logActivity(orgId, userId, "event", event.id, "updated", `Updated event: ${name}`);
        return event.id;
      }
      const { data, error } = await supabase.from("events").insert({ ...row, organization_id: orgId, created_by: userId, event_number: 0 }).select("id").single();
      if (error) throw error;
      await logActivity(orgId, userId, "event", data.id, "created", `New event: ${name}`);
      return data.id;
    },
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: ["events", orgId] });
      await qc.invalidateQueries({ queryKey: ["event", id] });
      await qc.invalidateQueries({ queryKey: ["dashboard", orgId] });
      toast.success(event ? "Event updated" : "Event created");
      onDone(id);
    },
    onError: (e) => toast.error(e.message),
  });
  const v = event;
  return (
    <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }} className="grid gap-4 sm:grid-cols-2">
      <FormField label="Event name *" className="sm:col-span-2"><Input name="name" defaultValue={v?.name ?? ""} required /></FormField>
      <FormField label="Client"><NativeSelect name="client_id" defaultValue={v?.client_id ?? ""} placeholder="No client" options={(clients.data ?? []).map((c) => ({ value: c.id, label: c.full_name }))} /></FormField>
      <FormField label="Category"><NativeSelect name="category" defaultValue={v?.category ?? ""} placeholder="Select" options={EVENT_CATEGORIES.map((c) => ({ value: c, label: c }))} /></FormField>
      <FormField label="Start date *"><Input name="start_date" type="date" defaultValue={v?.start_date ?? ""} required /></FormField>
      <FormField label="End date"><Input name="end_date" type="date" defaultValue={v?.end_date ?? ""} /></FormField>
      <FormField label="Status"><NativeSelect name="status" defaultValue={v?.status ?? "planning"} options={EVENT_STATUSES} /></FormField>
      <FormField label="Project manager"><NativeSelect name="manager_id" defaultValue={v?.manager_id ?? ""} placeholder="Unassigned" options={(members.data ?? []).map((m) => ({ value: m.user_id, label: m.profiles?.full_name ?? "Member" }))} /></FormField>
      <FormField label="Branch"><NativeSelect name="branch_id" defaultValue={v?.branch_id ?? ""} placeholder="—" options={(branches.data ?? []).map((b) => ({ value: b.id, label: b.name }))} /></FormField>
      <FormField label="Guest count"><Input name="guest_count" type="number" min={0} defaultValue={v?.guest_count ?? ""} /></FormField>
      <FormField label="Venue"><Input name="venue" defaultValue={v?.venue ?? ""} /></FormField>
      <FormField label="City / location"><Input name="location" defaultValue={v?.location ?? ""} /></FormField>
      <div className="grid gap-4 border-t pt-4 sm:col-span-2 sm:grid-cols-2">
        <FormField label="Estimated revenue (₹)"><Input name="estimated_revenue" type="number" min={0} step="0.01" defaultValue={v?.estimated_revenue ?? ""} /></FormField>
        <FormField label="Budget (₹)"><Input name="budget" type="number" min={0} step="0.01" defaultValue={v?.budget ?? ""} /></FormField>
        <FormField label="Estimated expenses (₹)"><Input name="estimated_expenses" type="number" min={0} step="0.01" defaultValue={v?.estimated_expenses ?? ""} /></FormField>
        <FormField label="Actual expenses (₹)"><Input name="actual_expenses" type="number" min={0} step="0.01" defaultValue={v?.actual_expenses ?? ""} /></FormField>
      </div>
      <FormField label="Description" className="sm:col-span-2"><Textarea name="description" rows={3} defaultValue={v?.description ?? ""} /></FormField>
      <div className="flex justify-end border-t pt-4 sm:col-span-2">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : event ? "Save changes" : "Create event"}</Button>
      </div>
    </form>
  );
}
