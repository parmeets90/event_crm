CREATE TABLE public.staff_shifts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 staff_id uuid NOT NULL REFERENCES public.staff_members(id) ON DELETE RESTRICT,
 event_id uuid REFERENCES public.events(id) ON DELETE RESTRICT,
 shift_date date NOT NULL,
 start_time time NOT NULL,
 end_time time NOT NULL,
 role text,
 attendance text NOT NULL DEFAULT 'scheduled' CHECK (attendance IN ('scheduled','present','late','absent')),
 check_in time,
 check_out time,
 notes text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (attendance NOT IN ('scheduled','absent') OR (check_in IS NULL AND check_out IS NULL))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_shifts TO authenticated;
GRANT ALL ON public.staff_shifts TO service_role;
ALTER TABLE public.staff_shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY shifts_view ON public.staff_shifts FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'view'));
CREATE POLICY shifts_create ON public.staff_shifts FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'staff', 'create'));
CREATE POLICY shifts_edit ON public.staff_shifts FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'staff', 'edit'));
CREATE POLICY shifts_delete ON public.staff_shifts FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'staff', 'delete'));
CREATE INDEX shifts_org_date_idx ON public.staff_shifts(organization_id, shift_date);
CREATE INDEX shifts_staff_idx ON public.staff_shifts(staff_id);
CREATE INDEX shifts_event_idx ON public.staff_shifts(event_id);
CREATE OR REPLACE FUNCTION public.check_staff_shift() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.staff_members s WHERE s.id = NEW.staff_id AND s.organization_id = NEW.organization_id) THEN
  RAISE EXCEPTION 'Staff member belongs to another workspace';
 END IF;
 IF NEW.event_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.events e WHERE e.id = NEW.event_id AND e.organization_id = NEW.organization_id) THEN
  RAISE EXCEPTION 'Event belongs to another workspace';
 END IF;
 IF TG_OP = 'UPDATE' AND NEW.organization_id <> OLD.organization_id THEN
  RAISE EXCEPTION 'A shift cannot move to another workspace';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER shifts_check BEFORE INSERT OR UPDATE ON public.staff_shifts FOR EACH ROW EXECUTE FUNCTION public.check_staff_shift();
CREATE TRIGGER shifts_updated BEFORE UPDATE ON public.staff_shifts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();