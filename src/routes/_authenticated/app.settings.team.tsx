import { fdText } from "@/lib/form-data";
import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Copy, Trash2, UserMinus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, ErrorNote, PageHeader, Pill } from "@/components/app/ui";
import { NativeSelect } from "@/components/app/NativeSelect";
import { useMembers, useOrg } from "@/lib/org";
import { ROLES, labelOf, type OrgRole } from "@/lib/constants";
import { initials } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/app/settings/team")({
  component: Team,
});

function Team() {
  const { orgId, userId, can } = useOrg();
  const qc = useQueryClient();
  const members = useMembers();
  const manage = can("team", "manage");
  const [role, setRole] = useState<OrgRole>("event_manager");
  const invites = useQuery({
    queryKey: ["invitations", orgId],
    enabled: manage,
    queryFn: async () => { const { data, error } = await supabase.from("invitations").select("*").eq("organization_id", orgId).eq("status", "pending").order("created_at"); if (error) throw error; return data ?? []; },
  });
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["members", orgId] }), qc.invalidateQueries({ queryKey: ["invitations", orgId] })]);

  const invite = useMutation({
    mutationFn: async (email: string) => {
      if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a valid email");
      const { error } = await supabase.from("invitations").insert({ organization_id: orgId, email: email.toLowerCase(), role, invited_by: userId });
      if (error) throw new Error(error.code === "23505" ? "That email already has an invitation" : error.message);
    },
    onSuccess: async () => { await refresh(); toast.success("Invitation recorded — share the sign-up link with them"); },
    onError: (e) => toast.error(e.message),
  });
  const changeRole = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: OrgRole }) => { const { error } = await supabase.from("organization_members").update({ role }).eq("id", id); if (error) throw error; },
    onSuccess: async () => { await refresh(); toast.success("Role updated"); },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("organization_members").delete().eq("id", id); if (error) throw error; },
    onSuccess: async () => { await refresh(); toast.success("Member removed"); },
    onError: (e) => toast.error(e.message),
  });
  const revoke = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("invitations").delete().eq("id", id); if (error) throw error; },
    onSuccess: refresh,
  });

  return (
    <>
      <PageHeader title="Team members" subtitle="People with access to this workspace and their roles." />
      {members.isError && <ErrorNote error={members.error} />}
      <div className="grid gap-4">
        <Card title={`Members${members.data ? ` · ${members.data.length}` : ""}`}>
          {members.isPending ? <Skeleton className="h-32" /> : (
            <ul className="-my-2 divide-y">
              {members.data?.map((m) => (
                <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_220px_auto]">
                  <span className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold">{initials(m.profiles?.full_name)}</span>
                  <span className="min-w-0"><span className="block truncate text-sm font-medium">{m.profiles?.full_name ?? "Unnamed member"}{m.user_id === userId && <span className="ml-1.5 text-xs text-muted-foreground">(you)</span>}</span></span>
                  {manage && m.role !== "owner" && m.user_id !== userId ? (
                    <>
                      <NativeSelect value={m.role} options={ROLES.filter((r) => r.value !== "owner")} aria-label="Role" onChange={(e) => { const r = ROLES.find((x) => x.value === e.target.value); if (r) changeRole.mutate({ id: m.id, role: r.value }); }} />
                      <Button size="icon" variant="ghost" aria-label="Remove member" onClick={() => { if (window.confirm("Remove this member from the workspace?")) remove.mutate(m.id); }}><UserMinus className="size-4" /></Button>
                    </>
                  ) : <span className="col-span-2 sm:text-right"><Pill tone={m.role === "owner" ? "gold" : "neutral"}>{labelOf(ROLES, m.role)}</Pill></span>}
                </li>
              ))}
            </ul>
          )}
        </Card>
        {manage && (
          <Card title="Invite people">
            <form onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = e.currentTarget; invite.mutate(fdText(new FormData(f), "email").trim(), { onSuccess: () => f.reset() }); }} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
              <Input name="email" type="email" placeholder="colleague@company.com" aria-label="Email" />
              <NativeSelect value={role} options={ROLES.filter((r) => r.value !== "owner")} aria-label="Role" onChange={(e) => { const r = ROLES.find((x) => x.value === e.target.value); if (r) setRole(r.value); }} />
              <Button type="submit" disabled={invite.isPending}>Invite</Button>
            </form>
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-muted px-3 py-2.5 text-xs text-muted-foreground">
              Invitation emails aren't sent automatically yet. Invitees join by signing up with the invited email at
              <code className="rounded bg-card px-1.5 py-0.5">{typeof window === "undefined" ? "/auth" : `${window.location.origin}/auth?mode=signup`}</code>
              <Button size="sm" variant="ghost" className="h-6 px-2" onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/auth?mode=signup`).then(() => toast.success("Link copied"))}><Copy className="size-3" /> Copy</Button>
            </div>
            {(invites.data ?? []).length > 0 && (
              <ul className="mt-4 divide-y border-t">
                {invites.data?.map((i) => (
                  <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-2.5 text-sm">
                    <span className="truncate">{i.email}</span><Pill>{labelOf(ROLES, i.role)}</Pill>
                    <Button size="icon" variant="ghost" aria-label={`Revoke invitation for ${i.email}`} onClick={() => revoke.mutate(i.id)}><Trash2 className="size-4" /></Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
