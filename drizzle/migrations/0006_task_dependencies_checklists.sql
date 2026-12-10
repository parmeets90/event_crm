CREATE TABLE public.task_dependencies (
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  depends_on_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (task_id, depends_on_id),
  CHECK (task_id <> depends_on_id)
);
CREATE INDEX ON public.task_dependencies (depends_on_id);

CREATE OR REPLACE FUNCTION public.check_task_dependency()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (SELECT count(*) FROM public.tasks WHERE id IN (NEW.task_id, NEW.depends_on_id) AND organization_id = NEW.organization_id) <> 2 THEN
    RAISE EXCEPTION 'Both tasks must belong to this workspace';
  END IF;
  IF EXISTS (
    WITH RECURSIVE up(id) AS (
      SELECT depends_on_id FROM public.task_dependencies WHERE task_id = NEW.depends_on_id
      UNION SELECT d.depends_on_id FROM public.task_dependencies d JOIN up ON d.task_id = up.id
    ) SELECT 1 FROM up WHERE id = NEW.task_id) OR NEW.depends_on_id = NEW.task_id THEN
    RAISE EXCEPTION 'This dependency would create a loop';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER task_dependencies_check BEFORE INSERT OR UPDATE ON public.task_dependencies FOR EACH ROW EXECUTE FUNCTION public.check_task_dependency();

CREATE TABLE public.event_checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  phase text NOT NULL CHECK (phase IN ('readiness','closure')),
  title text NOT NULL,
  done_at timestamptz,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.event_checklist_items (event_id);
CREATE TRIGGER event_checklist_org BEFORE INSERT OR UPDATE ON public.event_checklist_items FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_dependencies, public.event_checklist_items TO authenticated;
GRANT ALL ON public.task_dependencies, public.event_checklist_items TO service_role;
ALTER TABLE public.task_dependencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_checklist_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "members view deps" ON public.task_dependencies FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "editors add deps" ON public.task_dependencies FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'tasks', 'edit'));
CREATE POLICY "editors remove deps" ON public.task_dependencies FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'tasks', 'edit'));

CREATE POLICY "members view checklist" ON public.event_checklist_items FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "editors add checklist" ON public.event_checklist_items FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "editors update checklist" ON public.event_checklist_items FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "editors delete checklist" ON public.event_checklist_items FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit'));