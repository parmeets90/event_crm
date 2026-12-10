import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useOrg } from "@/lib/org";
import { parseItems } from "@/lib/task-templates";
import type { TemplateRow } from "./TemplateForm";

export function useTaskTemplates() {
  const { orgId } = useOrg();
  return useQuery({
    queryKey: ["task-templates", orgId],
    queryFn: async (): Promise<TemplateRow[]> => {
      const { data, error } = await supabase.from("task_templates").select("id, name, description, is_active, items").eq("organization_id", orgId).order("name");
      if (error) throw error;
      return (data ?? []).map((t) => ({ ...t, items: parseItems(t.items) }));
    },
  });
}
