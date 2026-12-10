import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, Workflow } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { EmptyState, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { TemplateForm, type TemplateRow } from "@/components/app/automation/TemplateForm";
import { useTaskTemplates } from "@/components/app/automation/use-templates";
import { useOrg } from "@/lib/org";
import { offsetLabel } from "@/lib/task-templates";

export const Route = createFileRoute("/_authenticated/app/automation")({
  head: () => ({ meta: [{ title: "Automation Center · EventFlow" }, { name: "description", content: "Reusable task templates that add a full set of dated tasks to an event in one step." }] }),
  component: AutomationPage,
});

function AutomationPage() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const q = useTaskTemplates();
  const [editing, setEditing] = useState<TemplateRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<TemplateRow | null>(null);
  const canEdit = can("tasks", "edit");
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("task_templates").delete().eq("id", id); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["task-templates", orgId] }); toast.success("Template removed"); setDeleting(null); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div>
      <PageHeader title="Automation Center" subtitle="Task templates: apply one from an event's Tasks tab to add every task with its due date worked out from the event start." actions={canEdit && <Button onClick={() => setEditing("new")}><Plus className="size-4" /> New template</Button>} />
      {q.error ? <ErrorNote error={q.error} /> : !q.data ? <Skeleton className="h-40" /> : q.data.length === 0 ? (
        <EmptyState icon={Workflow} title="No task templates yet" body="Save the tasks you repeat for every wedding, conference or launch, then add them to an event in one click." action={canEdit && <Button onClick={() => setEditing("new")}><Plus className="size-4" /> New template</Button>} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {q.data.map((t) => (
            <section key={t.id} className="rounded-xl border bg-card">
              <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b px-4 py-3">
                <div className="min-w-0"><h2 className="truncate text-sm font-semibold">{t.name}</h2>{t.description && <p className="truncate text-xs text-muted-foreground">{t.description}</p>}</div>
                <div className="flex shrink-0 items-center gap-1">
                  {!t.is_active && <Pill tone="neutral">Inactive</Pill>}
                  {canEdit && <><Button size="icon" variant="ghost" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}><Pencil className="size-4" /></Button><Button size="icon" variant="ghost" aria-label={`Remove ${t.name}`} onClick={() => setDeleting(t)}><Trash2 className="size-4" /></Button></>}
                </div>
              </header>
              <ul className="divide-y text-sm">
                {t.items.toSorted((a, b) => a.offset_days - b.offset_days).map((i) => <li key={i.title} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-2"><span className="min-w-0 truncate">{i.title}</span><span className="text-xs text-muted-foreground">{offsetLabel(i.offset_days)}</span></li>)}
              </ul>
            </section>
          ))}
        </div>
      )}
      <Sheet open={editing !== null} onOpenChange={(v) => !v && setEditing(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader><SheetTitle>{editing === "new" ? "New template" : "Edit template"}</SheetTitle></SheetHeader>
          <div className="p-4">{editing !== null && <TemplateForm template={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}</div>
        </SheetContent>
      </Sheet>
      <AlertDialog open={deleting !== null} onOpenChange={(v) => !v && setDeleting(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Remove {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>Tasks already added to events stay as they are.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction disabled={del.isPending} onClick={() => deleting && del.mutate(deleting.id)}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}
