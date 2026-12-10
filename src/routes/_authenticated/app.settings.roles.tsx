import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Minus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorNote, PageHeader } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useOrg } from "@/lib/org";
import { ROLES, type OrgRole } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/settings/roles")({
  component: Roles,
});

const MODULES = ["dashboard", "leads", "clients", "quotations", "catalogue", "events", "tasks", "finance", "inventory", "vendors", "staff", "documents", "reports", "team", "settings"];
const ACTIONS = ["view", "create", "edit", "delete", "approve", "export", "assign", "manage"];

function Roles() {
  const { orgId, can } = useOrg();
  const qc = useQueryClient();
  const editable = can("settings", "manage");
  const [role, setRole] = useState<OrgRole>("event_manager");
  const q = useQuery({
    queryKey: ["role-matrix", orgId, role],
    queryFn: async () => {
      const { data, error } = await supabase.from("role_permissions").select("organization_id, module, action").eq("role", role);
      if (error) throw error;
      const own = (data ?? []).filter((r) => r.organization_id === orgId);
      const rows = own.length ? own : (data ?? []).filter((r) => r.organization_id === null);
      return { custom: own.length > 0, set: new Set(rows.map((r) => `${r.module}:${r.action}`)) };
    },
  });
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const current = draft ?? q.data?.set ?? new Set<string>();
  const fixed = role === "owner" || role === "admin";
  const dirty = useMemo(() => draft !== null, [draft]);

  const save = useMutation({
    mutationFn: async (reset: boolean) => {
      const del = await supabase.from("role_permissions").delete().eq("organization_id", orgId).eq("role", role);
      if (del.error) throw del.error;
      if (reset) return;
      const rows = [...current].map((k) => { const [module = "", action = ""] = k.split(":"); return { organization_id: orgId, role, module, action }; });
      if (rows.length === 0) rows.push({ organization_id: orgId, role, module: "dashboard", action: "none" });
      const ins = await supabase.from("role_permissions").insert(rows);
      if (ins.error) throw ins.error;
    },
    onSuccess: async () => { setDraft(null); await qc.invalidateQueries({ queryKey: ["role-matrix", orgId] }); await qc.invalidateQueries({ queryKey: ["role-permissions", orgId] }); toast.success("Permissions saved"); },
    onError: (e) => toast.error(e.message),
  });

  const toggle = (k: string) => {
    if (!editable || fixed) return;
    const n = new Set(current);
    if (n.has(k)) n.delete(k); else n.add(k);
    setDraft(n);
  };

  return (
    <>
      <PageHeader title="Roles & permissions" subtitle="Control what each role can see and do. Enforced by the database, not just the screen." actions={
        <div className="w-56"><NativeSelect value={role} options={ROLES} aria-label="Role" onChange={(e) => { const r = ROLES.find((x) => x.value === e.target.value); if (r) { setRole(r.value); setDraft(null); } }} /></div>
      } />
      {q.isError && <ErrorNote error={q.error} />}
      {fixed && <p className="mb-4 rounded-lg bg-champagne-soft px-4 py-3 text-sm">{role === "owner" ? "Business owners" : "Admins"} always have full access.</p>}
      {q.isPending ? <Skeleton className="h-96" /> : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b"><th className="px-4 py-3 text-left font-medium text-muted-foreground">Module</th>{ACTIONS.map((a) => <th key={a} className="px-2 py-3 text-center text-xs font-medium capitalize text-muted-foreground">{a}</th>)}</tr></thead>
            <tbody>
              {MODULES.map((m) => (
                <tr key={m} className="border-b last:border-0">
                  <td className="px-4 py-2.5 font-medium capitalize">{m}</td>
                  {ACTIONS.map((a) => {
                    const on = fixed || current.has(`${m}:${a}`);
                    return (
                      <td key={a} className="px-2 py-2 text-center">
                        <button type="button" aria-label={`${m} ${a}`} aria-pressed={on} disabled={!editable || fixed} onClick={() => toggle(`${m}:${a}`)}
                          className={cn("inline-flex size-7 items-center justify-center rounded-md border transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground/50 hover:bg-muted", (!editable || fixed) && "cursor-default")}>
                          {on ? <Check className="size-3.5" /> : <Minus className="size-3" />}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editable && !fixed && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <span className="mr-auto text-xs text-muted-foreground">{q.data?.custom ? "Customised for this workspace" : "Using EventFlow defaults"}</span>
          {q.data?.custom && <Button variant="ghost" onClick={() => save.mutate(true)}>Reset to defaults</Button>}
          <Button disabled={!dirty || save.isPending} onClick={() => save.mutate(false)}>Save permissions</Button>
        </div>
      )}
    </>
  );
}
