CREATE TABLE public.maintenance_records (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
 quantity integer NOT NULL CHECK (quantity > 0),
 issue text NOT NULL CHECK (length(trim(issue)) > 0),
 repairer text,
 sent_on date NOT NULL DEFAULT current_date,
 expected_back date,
 returned_on date,
 cost numeric NOT NULL DEFAULT 0 CHECK (cost >= 0),
 status text NOT NULL DEFAULT 'in_repair' CHECK (status IN ('in_repair','returned','written_off')),
 notes text,
 recorded_by uuid DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (expected_back IS NULL OR expected_back >= sent_on),
 CHECK (returned_on IS NULL OR returned_on >= sent_on)
);
GRANT SELECT, INSERT, UPDATE ON public.maintenance_records TO authenticated;
GRANT ALL ON public.maintenance_records TO service_role;
ALTER TABLE public.maintenance_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY mr_view ON public.maintenance_records FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'inventory','view'));
CREATE POLICY mr_create ON public.maintenance_records FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'inventory','edit'));
CREATE POLICY mr_edit ON public.maintenance_records FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'inventory','edit')) WITH CHECK (public.has_org_permission(organization_id,'inventory','edit'));
CREATE INDEX mr_org_idx ON public.maintenance_records(organization_id, status);
CREATE INDEX mr_item_idx ON public.maintenance_records(item_id);
CREATE OR REPLACE FUNCTION public.apply_maintenance() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  IF NEW.status <> 'in_repair' THEN RAISE EXCEPTION 'New maintenance records start as in repair'; END IF;
  NEW.returned_on := NULL; NEW.recorded_by := auth.uid();
  INSERT INTO public.stock_movements(organization_id, item_id, kind, quantity, reason, movement_date, notes)
   VALUES (NEW.organization_id, NEW.item_id, 'out', NEW.quantity, 'repair', NEW.sent_on, 'Maintenance: ' || NEW.issue);
  RETURN NEW;
 END IF;
 IF NEW.organization_id <> OLD.organization_id OR NEW.item_id <> OLD.item_id OR NEW.quantity <> OLD.quantity OR NEW.sent_on <> OLD.sent_on THEN
  RAISE EXCEPTION 'Item, quantity and sent date are locked once recorded';
 END IF;
 IF OLD.status <> 'in_repair' THEN RAISE EXCEPTION 'This maintenance record is closed and locked'; END IF;
 IF NEW.status = 'returned' THEN
  NEW.returned_on := coalesce(NEW.returned_on, current_date);
  INSERT INTO public.stock_movements(organization_id, item_id, kind, quantity, reason, movement_date, notes)
   VALUES (NEW.organization_id, NEW.item_id, 'in', NEW.quantity, 'repaired', NEW.returned_on, 'Maintenance: ' || NEW.issue);
 ELSIF NEW.status = 'written_off' THEN
  NEW.returned_on := NULL;
 ELSE
  NEW.returned_on := NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER mr_apply BEFORE INSERT OR UPDATE ON public.maintenance_records FOR EACH ROW EXECUTE FUNCTION public.apply_maintenance();
CREATE TRIGGER mr_updated BEFORE UPDATE ON public.maintenance_records FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();