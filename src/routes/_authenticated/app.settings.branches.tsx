import { fdText } from "@/lib/form-data";
import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { useOrg } from "@/lib/org";

export const Route = createFileRoute("/_authenticated/app/settings/branches")({
  component: Branches,
});

function Branches() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["branches", orgId, "full"],
    queryFn: async () => { const { data, error } = await supabase.from("branches").select("*").eq("organization_id", orgId).order("created_at"); if (error) throw error; return data ?? []; },
  });
  const inv = () => qc.invalidateQueries({ queryKey: ["branches", orgId] });
  const add = useMutation({
    mutationFn: async (fd: FormData) => {
      const name = fdText(fd, "name").trim();
      if (name.length < 2) throw new Error("Branch name is required");
      const { error } = await supabase.from("branches").insert({ organization_id: orgId, name, city: fdText(fd, "city").trim() || null });
      if (error) throw error;
    },
    onSuccess: async () => { await inv(); toast.success("Branch added"); },
    onError: (e) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("branches").delete().eq("id", id); if (error) throw error; },
    onSuccess: async () => { await inv(); toast.success("Branch removed"); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <>
      <PageHeader title="Branches" subtitle="Offices and locations your business operates from." />
      {q.isError && <ErrorNote error={q.error} />}
      <Card>
        {q.isPending ? <Skeleton className="h-32" /> : (
          <ul className="-my-2 divide-y">
            {q.data?.map((b) => (
              <li key={b.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                <span className="min-w-0"><span className="flex items-center gap-2 text-sm font-medium">{b.name}{b.is_head_office && <Pill tone="gold">Head office</Pill>}</span><span className="text-xs text-muted-foreground">{b.city ?? "—"}</span></span>
                {can("settings", "manage") && !b.is_head_office && <Button size="icon" variant="ghost" aria-label={`Remove ${b.name}`} onClick={() => { if (window.confirm(`Remove ${b.name}?`)) del.mutate(b.id); }}><Trash2 className="size-4" /></Button>}
              </li>
            ))}
          </ul>
        )}
        {can("settings", "manage") && (
          <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; add.mutate(new FormData(f), { onSuccess: () => f.reset() }); }} className="mt-4 grid gap-2 border-t pt-4 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
            <Input name="name" placeholder="Branch name" aria-label="Branch name" />
            <Input name="city" placeholder="City" aria-label="City" />
            <Button type="submit" disabled={add.isPending}>Add branch</Button>
          </form>
        )}
      </Card>
    </>
  );
}
