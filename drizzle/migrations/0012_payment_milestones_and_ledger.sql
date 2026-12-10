CREATE TABLE public.payment_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  title text NOT NULL,
  due_date date NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payment_milestones_event_idx ON public.payment_milestones (event_id, sort_order);
CREATE INDEX payment_milestones_org_due_idx ON public.payment_milestones (organization_id, due_date);
CREATE TRIGGER payment_milestones_touch BEFORE UPDATE ON public.payment_milestones FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  payment_number integer NOT NULL DEFAULT 0,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
  milestone_id uuid REFERENCES public.payment_milestones(id) ON DELETE SET NULL,
  payment_date date NOT NULL DEFAULT current_date,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  method text NOT NULL DEFAULT 'bank_transfer' CHECK (method IN ('bank_transfer','upi','cheque','cash','card','other')),
  reference text,
  notes text,
  recorded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, payment_number)
);
CREATE INDEX payments_event_idx ON public.payments (event_id);
CREATE INDEX payments_milestone_idx ON public.payments (milestone_id);
CREATE INDEX payments_org_date_idx ON public.payments (organization_id, payment_date DESC);
CREATE TRIGGER payments_number BEFORE INSERT ON public.payments FOR EACH ROW EXECUTE FUNCTION public.assign_number('payment_number');
CREATE TRIGGER payments_touch BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.check_payment_milestone_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'The event belongs to another workspace';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER payment_milestones_event BEFORE INSERT OR UPDATE ON public.payment_milestones FOR EACH ROW EXECUTE FUNCTION public.check_payment_milestone_event();

CREATE OR REPLACE FUNCTION public.check_payment_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'The event belongs to another workspace';
  END IF;
  IF NEW.milestone_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.payment_milestones WHERE id = NEW.milestone_id AND event_id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'The payment milestone must belong to the same event and workspace';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER payments_event BEFORE INSERT OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.check_payment_event();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_milestones, public.payments TO authenticated;
GRANT ALL ON public.payment_milestones, public.payments TO service_role;
ALTER TABLE public.payment_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view payment milestones" ON public.payment_milestones FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'view'));
CREATE POLICY "create payment milestones" ON public.payment_milestones FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'finance', 'create'));
CREATE POLICY "edit payment milestones" ON public.payment_milestones FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'finance', 'edit'));
CREATE POLICY "delete payment milestones" ON public.payment_milestones FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'delete'));
CREATE POLICY "view payments" ON public.payments FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'view'));
CREATE POLICY "create payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'finance', 'create'));
CREATE POLICY "edit payments" ON public.payments FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'finance', 'edit'));
CREATE POLICY "delete payments" ON public.payments FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'finance', 'delete'));