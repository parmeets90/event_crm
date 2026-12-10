import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/app/NativeSelect";
import { FormField } from "@/components/app/forms/FormField";
import { PRIORITIES } from "@/lib/constants";
import { useOrg } from "@/lib/org";
import { fdText } from "@/lib/form-data";
import type { Priority, TemplateItem } from "@/lib/task-templates";

export type TemplateRow = { id: string; name: string; description: string | null; is_active: boolean; items: TemplateItem[] };
type Draft = { key: number; title: string; when: string; priority: Priority };

let seq = 0;
const blank = (): Draft => ({ key: ++seq, title: "", when: "-7", priority: "medium" });

export function TemplateForm({ template, onDone }: { template?: TemplateRow | undefined; onDone: () => void }) {
  const { orgId, userId } = useOrg();
  const qc = useQueryClient();
  const [rows, setRows] = useState<Draft[]>(() => template?.items.length ? template.items.map((i) => ({ key: ++seq, title: i.title, when: String(i.offset_days), priority: i.priority })) : [blank()]);
  const set = (key: number, patch: Partial<Draft>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const save = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name");
      if (!name) throw new Error("Name is required");
      const items: TemplateItem[] = [];
      for (const r of rows) {
        if (!r.title.trim()) continue;
        const n = Number.parseInt(r.when, 10);
        if (!Number.isInteger(n) || Math.abs(n) > 730) throw new Error(`"${r.title}": days must be a whole number between -730 and 730`);
        items.push({ title: r.title.trim(), offset_days: n, priority: r.priority });
      }
      if (items.length === 0) throw new Error("Add at least one task");
      const body = { name, description: fdText(fd, "description") || null, is_active: fd.get("is_active") === "on", items };
      const { error } = template
        ? await supabase.from("task_templates").update(body).eq("id", template.id)
        : await supabase.from("task_templates").insert({ ...body, organization_id: orgId, created_by: userId });
      if (error) throw error;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["task-templates", orgId] }); toast.success("Template saved"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }} className="grid gap-4">
      <FormField label="Template name *"><Input name="name" required defaultValue={template?.name} placeholder="Wedding — standard" /></FormField>
      <FormField label="Note"><Textarea name="description" rows={2} defaultValue={template?.description ?? ""} /></FormField>
      <div>
        <p className="mb-1 text-sm font-medium">Tasks</p>
        <p className="mb-2 text-xs text-muted-foreground">Days from the event start: −14 means two weeks before, 0 the start day, 1 the day after.</p>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={r.key} className="grid grid-cols-[minmax(0,1fr)_5rem_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_5rem_7rem_auto]">
              <Input aria-label={`Task ${i + 1}`} value={r.title} placeholder="Task" onChange={(e) => set(r.key, { title: e.target.value })} />
              <Input aria-label={`Days for task ${i + 1}`} type="number" value={r.when} onChange={(e) => set(r.key, { when: e.target.value })} />
              <div className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto"><NativeSelect aria-label={`Priority for task ${i + 1}`} value={r.priority} options={PRIORITIES} onChange={(e) => { const p = PRIORITIES.find((x) => x.value === e.target.value); if (p) set(r.key, { priority: p.value }); }} /></div>
              <Button type="button" size="icon" variant="ghost" aria-label={`Remove task ${i + 1}`} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}><Trash2 className="size-4" /></Button>
            </div>
          ))}
        </div>
        <Button type="button" variant="outline" size="sm" className="mt-2" onClick={() => setRows((x) => [...x, blank()])}><Plus className="size-4" /> Add task</Button>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={template?.is_active ?? true} /> Available to apply</label>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onDone}>Cancel</Button><Button type="submit" disabled={save.isPending}>Save template</Button></div>
    </form>
  );
}
