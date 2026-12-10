import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useOrg } from "@/lib/org";
import { formatDate } from "@/lib/format";
import { planTasks } from "@/lib/task-templates";
import { useTaskTemplates } from "./use-templates";

export function ApplyTemplate({ eventId, eventStart, existingTitles, onDone }: { eventId: string; eventStart: string; existingTitles: string[]; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const templates = useTaskTemplates();
  const active = (templates.data ?? []).filter((t) => t.is_active);
  const [pick, setPick] = useState("");
  const chosen = active.find((t) => t.id === pick);
  const plan = chosen ? planTasks(chosen.items, eventStart, existingTitles) : null;
  const apply = useMutation({
    mutationFn: async () => {
      if (!plan || plan.create.length === 0) throw new Error("Nothing new to add");
      const { error } = await supabase.from("tasks").insert(plan.create.map((t) => ({ ...t, organization_id: orgId, created_by: userId, event_id: eventId, status: "todo" as const })));
      if (error) throw error;
      return plan.create.length;
    },
    onSuccess: async (n) => {
      for (const k of ["tasks", "dashboard", "timeline"]) await qc.invalidateQueries({ queryKey: [k, orgId] });
      toast.success(`${n} task${n === 1 ? "" : "s"} added`);
      onDone();
    },
    onError: (e) => toast.error(e.message),
  });
  if (templates.isSuccess && active.length === 0) return <p className="text-sm text-muted-foreground">No templates yet. Create one in <Link to="/app/automation" className="underline">Automation Center</Link>.</p>;
  return (
    <div className="grid gap-4">
      <NativeSelect aria-label="Template" value={pick} placeholder="Choose a template" options={active.map((t) => ({ value: t.id, label: t.name }))} onChange={(e) => setPick(e.target.value)} />
      {plan && (
        <div className="rounded-lg border">
          {plan.create.map((t) => <div key={t.title} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b px-3 py-2 text-sm last:border-0"><span className="min-w-0 truncate">{t.title}</span><span className="text-muted-foreground tabular-nums">{formatDate(t.due_date, "d MMM yyyy")}</span></div>)}
          {plan.create.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">This event already has every task in this template.</p>}
        </div>
      )}
      {plan && plan.skipped.length > 0 && <p className="text-xs text-muted-foreground">Already on this event, not added again: {plan.skipped.join(", ")}</p>}
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onDone}>Cancel</Button><Button disabled={!plan || plan.create.length === 0 || apply.isPending} onClick={() => apply.mutate()}>Add {plan?.create.length ?? 0} tasks</Button></div>
    </div>
  );
}
