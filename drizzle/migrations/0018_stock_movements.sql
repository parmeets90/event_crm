CREATE TABLE public.stock_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 item_id uuid NOT NULL REFERENCES public.inventory_items(id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK (kind IN ('in','out','transfer')),
 quantity integer NOT NULL CHECK (quantity > 0),
 reason text,
 from_warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE RESTRICT,
 to_warehouse_id uuid REFERENCES public.warehouses(id) ON DELETE RESTRICT,
 movement_date date NOT NULL DEFAULT current_date,
 notes text,
 recorded_by uuid DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY sm_view ON public.stock_movements FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'inventory','view'));
CREATE POLICY sm_create ON public.stock_movements FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'inventory','edit'));
CREATE INDEX sm_org_idx ON public.stock_movements(organization_id, movement_date DESC);
CREATE INDEX sm_item_idx ON public.stock_movements(item_id);
CREATE INDEX sm_from_idx ON public.stock_movements(from_warehouse_id);
CREATE INDEX sm_to_idx ON public.stock_movements(to_warehouse_id);
CREATE OR REPLACE FUNCTION public.apply_stock_movement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _item public.inventory_items;
BEGIN
 SELECT * INTO _item FROM public.inventory_items WHERE id = NEW.item_id AND organization_id = NEW.organization_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Item belongs to another workspace'; END IF;
 NEW.recorded_by := auth.uid();
 IF NEW.kind = 'transfer' THEN
  IF NEW.to_warehouse_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.warehouses w WHERE w.id = NEW.to_warehouse_id AND w.organization_id = NEW.organization_id) THEN
   RAISE EXCEPTION 'Choose a destination warehouse in this workspace';
  END IF;
  IF NEW.to_warehouse_id IS NOT DISTINCT FROM _item.warehouse_id THEN RAISE EXCEPTION 'Item is already in that warehouse'; END IF;
  NEW.from_warehouse_id := _item.warehouse_id;
  NEW.quantity := _item.quantity;
  IF NEW.quantity = 0 THEN RAISE EXCEPTION 'Item has no stock to transfer'; END IF;
  UPDATE public.inventory_items SET warehouse_id = NEW.to_warehouse_id WHERE id = _item.id;
 ELSE
  NEW.from_warehouse_id := NULL; NEW.to_warehouse_id := NULL;
  IF NEW.kind = 'out' AND NEW.quantity > _item.quantity THEN
   RAISE EXCEPTION 'Only % in stock', _item.quantity;
  END IF;
  UPDATE public.inventory_items SET quantity = quantity + CASE WHEN NEW.kind = 'in' THEN NEW.quantity ELSE -NEW.quantity END WHERE id = _item.id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER sm_apply BEFORE INSERT ON public.stock_movements FOR EACH ROW EXECUTE FUNCTION public.apply_stock_movement();