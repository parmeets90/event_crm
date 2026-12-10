CREATE TABLE public.event_functions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name text NOT NULL,
  function_date date NOT NULL,
  start_time time,
  end_time time,
  venue text,
  guest_count integer,
  budget numeric(14,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX event_functions_event_idx ON public.event_functions(event_id);
CREATE INDEX event_functions_org_date_idx ON public.event_functions(organization_id, function_date);

CREATE TABLE public.run_of_show_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  function_id uuid REFERENCES public.event_functions(id) ON DELETE CASCADE,
  cue_date date NOT NULL,
  cue_time time NOT NULL,
  duration_min integer,
  title text NOT NULL,
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  is_done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ros_event_idx ON public.run_of_show_items(event_id);
CREATE INDEX ros_function_idx ON public.run_of_show_items(function_id);
CREATE INDEX ros_owner_idx ON public.run_of_show_items(owner_id);
CREATE INDEX ros_org_idx ON public.run_of_show_items(organization_id);

CREATE TABLE public.event_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  title text NOT NULL,
  due_date date NOT NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX milestones_event_idx ON public.event_milestones(event_id);
CREATE INDEX milestones_org_idx ON public.event_milestones(organization_id);

ALTER TABLE public.tasks ADD COLUMN function_id uuid REFERENCES public.event_functions(id) ON DELETE SET NULL;
CREATE INDEX tasks_function_idx ON public.tasks(function_id);

-- Child rows must belong to an event (and function) of the same workspace
CREATE OR REPLACE FUNCTION public.check_event_child_org()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events e WHERE e.id = NEW.event_id AND e.organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Event does not belong to this workspace';
  END IF;
  IF TG_TABLE_NAME = 'run_of_show_items' AND NEW.function_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.event_functions f WHERE f.id = NEW.function_id AND f.event_id = NEW.event_id) THEN
    RAISE EXCEPTION 'Function does not belong to this event';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER event_functions_org_check BEFORE INSERT OR UPDATE ON public.event_functions FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE TRIGGER ros_org_check BEFORE INSERT OR UPDATE ON public.run_of_show_items FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE TRIGGER milestones_org_check BEFORE INSERT OR UPDATE ON public.event_milestones FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();

CREATE OR REPLACE FUNCTION public.check_task_function()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.function_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.event_functions f WHERE f.id = NEW.function_id AND f.event_id = NEW.event_id AND f.organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Function does not belong to this task''s event';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tasks_function_check BEFORE INSERT OR UPDATE OF function_id, event_id ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.check_task_function();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_functions, public.run_of_show_items, public.event_milestones TO authenticated;
GRANT ALL ON public.event_functions, public.run_of_show_items, public.event_milestones TO service_role;

ALTER TABLE public.event_functions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.run_of_show_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members view functions" ON public.event_functions FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "Editors add functions" ON public.event_functions FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "Editors change functions" ON public.event_functions FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "Editors remove functions" ON public.event_functions FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit'));

CREATE POLICY "Members view cues" ON public.run_of_show_items FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "Editors add cues" ON public.run_of_show_items FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "Editors change cues" ON public.run_of_show_items FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "Editors remove cues" ON public.run_of_show_items FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit'));

CREATE POLICY "Members view milestones" ON public.event_milestones FOR SELECT TO authenticated USING (public.is_org_member(organization_id));
CREATE POLICY "Editors add milestones" ON public.event_milestones FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "Editors change milestones" ON public.event_milestones FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY "Editors remove milestones" ON public.event_milestones FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit'));