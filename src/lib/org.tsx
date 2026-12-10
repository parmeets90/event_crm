import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { OrgRole } from "./constants";

export interface Membership {
  organization_id: string;
  role: OrgRole;
  org_name: string;
}

interface OrgContextValue {
  userId: string;
  email: string;
  memberships: Membership[];
  orgId: string;
  orgName: string;
  role: OrgRole;
  currency: string;
  switchOrg: (id: string) => void;
  can: (module: string, action: string) => boolean;
}

const OrgContext = createContext<OrgContextValue | null>(null);
const STORAGE_KEY = "eventflow.currentOrg";

export function useMembershipsQuery() {
  return useQuery({
    queryKey: ["memberships"],
    queryFn: async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not signed in");
      const { data, error } = await supabase
        .from("organization_members")
        .select("organization_id, role, organizations(name)")
        .eq("user_id", u.user.id)
        .eq("status", "active");
      if (error) throw error;
      const memberships: Membership[] = (data ?? []).map((m) => ({
        organization_id: m.organization_id,
        role: m.role,
        org_name: m.organizations?.name ?? "Workspace",
      }));
      return { userId: u.user.id, email: u.user.email ?? "", memberships };
    },
  });
}

export function OrgProvider({
  userId,
  email,
  memberships,
  children,
}: {
  userId: string;
  email: string;
  memberships: Membership[];
  children: ReactNode;
}) {
  const [stored, setStored] = useState<string | null>(null);
  useEffect(() => {
    setStored(window.localStorage.getItem(STORAGE_KEY));
  }, []);
  const current = memberships.find((m) => m.organization_id === stored) ?? memberships[0];
  if (!current) throw new Error("No workspace");
  const orgId = current.organization_id;

  const perms = useQuery({
    queryKey: ["role-permissions", orgId, current.role],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("role_permissions")
        .select("organization_id, module, action")
        .eq("role", current.role);
      if (error) throw error;
      const own = (data ?? []).filter((r) => r.organization_id === orgId);
      const rows = own.length > 0 ? own : (data ?? []).filter((r) => r.organization_id === null);
      return new Set(rows.map((r) => `${r.module}:${r.action}`));
    },
  });

  const settings = useQuery({
    queryKey: ["org-settings", orgId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("organization_settings")
        .select("currency")
        .eq("organization_id", orgId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const switchOrg = useCallback((id: string) => {
    window.localStorage.setItem(STORAGE_KEY, id);
    setStored(id);
  }, []);

  const value = useMemo<OrgContextValue>(
    () => ({
      userId,
      email,
      memberships,
      orgId,
      orgName: current.org_name,
      role: current.role,
      currency: settings.data?.currency ?? "INR",
      switchOrg,
      // UI hint only; the database enforces every permission through row-level security.
      can: (module, action) =>
        current.role === "owner" || current.role === "admin" || (perms.data?.has(`${module}:${action}`) ?? false),
    }),
    [userId, email, memberships, orgId, current, settings.data, switchOrg, perms.data],
  );

  return <OrgContext.Provider value={value}>{children}</OrgContext.Provider>;
}

export function useOrg(): OrgContextValue {
  const ctx = useContext(OrgContext);
  if (!ctx) throw new Error("useOrg must be used inside OrgProvider");
  return ctx;
}

export async function logActivity(
  orgId: string,
  userId: string,
  entity_type: string,
  entity_id: string | null,
  action: string,
  summary: string,
) {
  await supabase
    .from("activity_logs")
    .insert({ organization_id: orgId, actor_id: userId, entity_type, entity_id, action, summary });
}

export function useMembers() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ["members", orgId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("organization_members")
        .select("id, user_id, role, status, created_at, profiles(full_name)")
        .eq("organization_id", orgId)
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
}
