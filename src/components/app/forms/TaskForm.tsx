import { type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/app/NativeSelect";
import { PRIORITIES, TASK_STATUSES } from "@/lib/constants";
import { useMembers, useOrg } from "@/lib/org";
import { FormField, str } from "./FormField";

export function TaskForm({ eventId, leadId, onDone }: { eventId?: string; leadId?: string; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const members = useMembers();
  const events = useQuery({
    queryKey: ["events", orgId, "options"],
    queryFn: async () => (await supabase.from("events").select("id, name").eq("organization_id", orgId).order("start_date", { ascending: false })).data ?? [],
  });
  const functions = useQuery({
    queryKey: ["functions", orgId, eventId, "options"],
    enabled: !!eventId,
    queryFn: async () => (await supabase.from("event_functions").select("id, name, function_date").eq("event_id", eventId ?? "").order("function_date")).data ?? [],
  });
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const title = str(fd, "title");
      if (!title) throw new Error("Title is required");
      const { error } = await supabase.from("tasks").insert({
        organization_id: orgId, created_by: userId, title,
        description: str(fd, "description"), due_date: str(fd, "due_date"), assigned_to: str(fd, "assigned_to"),
        event_id: eventId ?? str(fd, "event_id"), function_id: eventId ? str(fd, "function_id") : null, lead_id: leadId ?? null,
        status: TASK_STATUSES.find((s) => s.value === fd.get("status"))?.value ?? "todo",
        priority: PRIORITIES.find((s) => s.value === fd.get("priority"))?.value ?? "medium",
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["tasks", orgId] });
      await qc.invalidateQueries({ queryKey: ["dashboard", orgId] });
      await qc.invalidateQueries({ queryKey: ["timeline", orgId] });
      toast.success("Task created");
      onDone();
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }} className="grid gap-4 sm:grid-cols-2">
      <FormField label="Title *" className="sm:col-span-2"><Input name="title" required /></FormField>
      <FormField label="Assignee"><NativeSelect name="assigned_to" defaultValue={userId} placeholder="Unassigned" options={(members.data ?? []).map((m) => ({ value: m.user_id, label: m.profiles?.full_name ?? "Member" }))} /></FormField>
      <FormField label="Due date"><Input name="due_date" type="date" /></FormField>
      <FormField label="Status"><NativeSelect name="status" defaultValue="todo" options={TASK_STATUSES} /></FormField>
      <FormField label="Priority"><NativeSelect name="priority" defaultValue="medium" options={PRIORITIES} /></FormField>
      {eventId && (functions.data ?? []).length > 0 && (
        <FormField label="Function" className="sm:col-span-2"><NativeSelect name="function_id" defaultValue="" placeholder="Whole event" options={(functions.data ?? []).map((f) => ({ value: f.id, label: f.name }))} /></FormField>
      )}
      {!eventId && !leadId && (
        <FormField label="Event" className="sm:col-span-2"><NativeSelect name="event_id" defaultValue="" placeholder="Not linked" options={(events.data ?? []).map((e) => ({ value: e.id, label: e.name }))} /></FormField>
      )}
      <FormField label="Description" className="sm:col-span-2"><Textarea name="description" rows={3} /></FormField>
      <div className="flex justify-end border-t pt-4 sm:col-span-2">
        <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Create task"}</Button>
      </div>
    </form>
  );
}
