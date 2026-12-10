CREATE TABLE public.staff_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 full_name text NOT NULL CHECK (length(trim(full_name)) > 0),
 designation text,
 team text,
 employment_type text NOT NULL DEFAULT 'employee' CHECK (employment_type IN ('employee','freelancer')),
 phone text, email text,
 day_rate numeric(14,2) NOT NULL DEFAULT 0 CHECK (day_rate >= 0),
 skills text[] NOT NULL DEFAULT '{}',
 notes text,
 is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.staff_assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE RESTRICT,
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
 role text NOT NULL CHECK (length(trim(role)) > 0),
 start_date date NOT NULL,
 end_date date NOT NULL,
 amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
 status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','confirmed','completed','cancelled')),
 notes text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (end_date >= start_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_members, public.staff_assignments TO authenticated;
GRANT ALL ON public.staff_members, public.staff_assignments TO service_role;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_view ON public.staff_members FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'view'));
CREATE POLICY staff_create ON public.staff_members FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'staff', 'create'));
CREATE POLICY staff_edit ON public.staff_members FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'staff', 'edit'));
CREATE POLICY staff_delete ON public.staff_members FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'delete'));
CREATE POLICY sa_view ON public.staff_assignments FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'view'));
CREATE POLICY sa_create ON public.staff_assignments FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'staff', 'create'));
CREATE POLICY sa_edit ON public.staff_assignments FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'staff', 'edit'));
CREATE POLICY sa_delete ON public.staff_assignments FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'delete'));
CREATE INDEX staff_org_idx ON public.staff_members(organization_id, full_name);
CREATE INDEX sa_org_idx ON public.staff_assignments(organization_id);
CREATE INDEX sa_staff_idx ON public.staff_assignments(staff_id);
CREATE INDEX sa_event_idx ON public.staff_assignments(event_id);
CREATE OR REPLACE FUNCTION public.check_staff_assignment_staff() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.staff_members s WHERE s.id = NEW.staff_id AND s.organization_id = NEW.organization_id) THEN
  RAISE EXCEPTION 'Staff member belongs to another workspace';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sa_check_event BEFORE INSERT OR UPDATE ON public.staff_assignments FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE TRIGGER sa_check_staff BEFORE INSERT OR UPDATE ON public.staff_assignments FOR EACH ROW EXECUTE FUNCTION public.check_staff_assignment_staff();
CREATE TRIGGER staff_updated BEFORE UPDATE ON public.staff_members FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER sa_updated BEFORE UPDATE ON public.staff_assignments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();