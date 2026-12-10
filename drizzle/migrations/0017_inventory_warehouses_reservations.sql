CREATE TABLE public.warehouses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 name text NOT NULL CHECK (length(trim(name)) > 0),
 city text, address text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.inventory_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE RESTRICT,
 name text NOT NULL CHECK (length(trim(name)) > 0),
 category text NOT NULL DEFAULT 'other',
 sku text, unit text NOT NULL DEFAULT 'pcs',
 quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
 notes text,
 is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.inventory_reservations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
 quantity integer NOT NULL CHECK (quantity > 0),
 start_date date NOT NULL, end_date date NOT NULL,
 status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','dispatched','returned','cancelled')),
 notes text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (end_date >= start_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.warehouses, public.inventory_items, public.inventory_reservations TO authenticated;
GRANT ALL ON public.warehouses, public.inventory_items, public.inventory_reservations TO service_role;
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;
CREATE POLICY wh_view ON public.warehouses FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'inventory','view'));
CREATE POLICY wh_create ON public.warehouses FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'inventory','create'));
CREATE POLICY wh_edit ON public.warehouses FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'inventory','edit')) WITH CHECK (public.has_org_permission(organization_id,'inventory','edit'));
CREATE POLICY wh_delete ON public.warehouses FOR DELETE TO authenticated USING (public.has_org_permission(organization_id,'inventory','delete'));
CREATE POLICY ii_view ON public.inventory_items FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'inventory','view'));
CREATE POLICY ii_create ON public.inventory_items FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'inventory','create'));
CREATE POLICY ii_edit ON public.inventory_items FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'inventory','edit')) WITH CHECK (public.has_org_permission(organization_id,'inventory','edit'));
CREATE POLICY ii_delete ON public.inventory_items FOR DELETE TO authenticated USING (public.has_org_permission(organization_id,'inventory','delete'));
CREATE POLICY ir_view ON public.inventory_reservations FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'inventory','view'));
CREATE POLICY ir_create ON public.inventory_reservations FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'inventory','create'));
CREATE POLICY ir_edit ON public.inventory_reservations FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'inventory','edit')) WITH CHECK (public.has_org_permission(organization_id,'inventory','edit'));
CREATE POLICY ir_delete ON public.inventory_reservations FOR DELETE TO authenticated USING (public.has_org_permission(organization_id,'inventory','delete'));
CREATE INDEX wh_org_idx ON public.warehouses(organization_id);
CREATE INDEX ii_org_idx ON public.inventory_items(organization_id, name);
CREATE INDEX ii_wh_idx ON public.inventory_items(warehouse_id);
CREATE INDEX ir_org_idx ON public.inventory_reservations(organization_id);
CREATE INDEX ir_item_dates_idx ON public.inventory_reservations(item_id, start_date, end_date);
CREATE INDEX ir_event_idx ON public.inventory_reservations(event_id);
CREATE OR REPLACE FUNCTION public.check_inventory_item_warehouse() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NEW.warehouse_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.warehouses w WHERE w.id = NEW.warehouse_id AND w.organization_id = NEW.organization_id) THEN
  RAISE EXCEPTION 'Warehouse belongs to another workspace';
 END IF;
 IF TG_OP = 'UPDATE' AND NEW.quantity < OLD.quantity AND EXISTS (
   SELECT 1 FROM generate_series(current_date, current_date + 730, interval '1 day') d
   WHERE (SELECT coalesce(sum(r.quantity),0) FROM public.inventory_reservations r WHERE r.item_id = NEW.id AND r.status IN ('reserved','dispatched') AND d::date BETWEEN r.start_date AND r.end_date) > NEW.quantity) THEN
  RAISE EXCEPTION 'Quantity is below what is already reserved for upcoming dates';
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.check_inventory_reservation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _owned integer; _peak integer;
BEGIN
 SELECT quantity INTO _owned FROM public.inventory_items WHERE id = NEW.item_id AND organization_id = NEW.organization_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item belongs to another workspace'; END IF;
 IF NEW.status IN ('reserved','dispatched') THEN
  SELECT max(s) INTO _peak FROM (
   SELECT NEW.quantity + coalesce((SELECT sum(r.quantity) FROM public.inventory_reservations r WHERE r.item_id = NEW.item_id AND r.id <> NEW.id AND r.status IN ('reserved','dispatched') AND d::date BETWEEN r.start_date AND r.end_date),0) s
   FROM generate_series(NEW.start_date, NEW.end_date, interval '1 day') d) x;
  IF _peak > _owned THEN
   RAISE EXCEPTION 'Only % available for these dates (requested %)', _owned - (_peak - NEW.quantity), NEW.quantity;
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ii_check BEFORE INSERT OR UPDATE ON public.inventory_items FOR EACH ROW EXECUTE FUNCTION public.check_inventory_item_warehouse();
CREATE TRIGGER ir_check_event BEFORE INSERT OR UPDATE ON public.inventory_reservations FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE TRIGGER ir_check BEFORE INSERT OR UPDATE ON public.inventory_reservations FOR EACH ROW EXECUTE FUNCTION public.check_inventory_reservation();
CREATE TRIGGER ii_updated BEFORE UPDATE ON public.inventory_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER ir_updated BEFORE UPDATE ON public.inventory_reservations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();