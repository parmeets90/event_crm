CREATE TABLE public.expenses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
 description text NOT NULL CHECK (length(trim(description)) > 0),
 category text NOT NULL DEFAULT 'other',
 supplier text,
 expense_date date NOT NULL,
 amount numeric(14,2) NOT NULL CHECK (amount > 0),
 is_paid boolean NOT NULL DEFAULT false,
 reference text,
 notes text,
 recorded_by uuid REFERENCES public.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses TO authenticated;
GRANT ALL ON public.expenses TO service_role;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY expenses_view ON public.expenses FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'view'));
CREATE POLICY expenses_create ON public.expenses FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'finance', 'create'));
CREATE POLICY expenses_edit ON public.expenses FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'finance', 'edit'));
CREATE POLICY expenses_delete ON public.expenses FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'delete'));
CREATE INDEX expenses_org_date_idx ON public.expenses(organization_id, expense_date);
CREATE INDEX expenses_event_idx ON public.expenses(event_id);
CREATE INDEX expenses_recorder_idx ON public.expenses(recorded_by);
CREATE TRIGGER expenses_check_event BEFORE INSERT OR UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE TRIGGER expenses_updated BEFORE UPDATE ON public.expenses FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();