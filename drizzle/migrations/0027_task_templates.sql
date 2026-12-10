CREATE TABLE public.task_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(trim(name)) > 0),
  description text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(items) = 'array'),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX task_templates_org_idx ON public.task_templates(organization_id);
CREATE INDEX task_templates_created_by_idx ON public.task_templates(created_by);
ALTER TABLE public.task_templates ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_templates TO authenticated;
CREATE POLICY "task templates view" ON public.task_templates FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'tasks', 'view'));
CREATE POLICY "task templates add" ON public.task_templates FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'tasks', 'edit'));
CREATE POLICY "task templates edit" ON public.task_templates FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'tasks', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'tasks', 'edit'));
CREATE POLICY "task templates delete" ON public.task_templates FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'tasks', 'edit'));
CREATE OR REPLACE FUNCTION public.guard_task_template() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.organization_id <> OLD.organization_id THEN RAISE EXCEPTION 'Workspace cannot change'; END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER task_templates_guard BEFORE INSERT OR UPDATE ON public.task_templates FOR EACH ROW EXECUTE FUNCTION public.guard_task_template();