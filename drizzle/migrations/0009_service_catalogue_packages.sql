INSERT INTO public.permissions (module, action)
SELECT 'catalogue', a FROM unnest(array['view','manage']) a ON CONFLICT DO NOTHING;
INSERT INTO public.role_permissions (organization_id, role, module, action)
SELECT null, r::public.org_role, 'catalogue', a FROM (VALUES
  ('branch_manager', array['view','manage']),
  ('sales_manager', array['view','manage']),
  ('sales_executive', array['view']),
  ('event_manager', array['view']),
  ('accountant', array['view']),
  ('inventory_manager', array['view'])
) d(r, acts), unnest(d.acts) a;

CREATE TABLE public.catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'Services',
  description text,
  unit text NOT NULL DEFAULT 'unit',
  sac_code text DEFAULT '998596',
  unit_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  unit_cost numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  gst_rate numeric(5,2) NOT NULL DEFAULT 18 CHECK (gst_rate BETWEEN 0 AND 28),
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX catalog_items_org_name_idx ON public.catalog_items (organization_id, lower(name));
CREATE INDEX catalog_items_org_active_idx ON public.catalog_items (organization_id, is_active);
CREATE TRIGGER catalog_items_touch BEFORE UPDATE ON public.catalog_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.catalog_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX catalog_packages_org_name_idx ON public.catalog_packages (organization_id, lower(name));
CREATE TRIGGER catalog_packages_touch BEFORE UPDATE ON public.catalog_packages FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.catalog_package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.catalog_packages(id) ON DELETE CASCADE,
  catalog_item_id uuid NOT NULL REFERENCES public.catalog_items(id) ON DELETE RESTRICT,
  quantity numeric(12,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  sort_order integer NOT NULL DEFAULT 0,
  UNIQUE (package_id, catalog_item_id)
);
CREATE INDEX catalog_package_items_package_idx ON public.catalog_package_items (package_id, sort_order);

CREATE OR REPLACE FUNCTION public.check_catalog_package_item() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.catalog_packages WHERE id = NEW.package_id AND organization_id = NEW.organization_id)
     OR NOT EXISTS (SELECT 1 FROM public.catalog_items WHERE id = NEW.catalog_item_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Package and service must belong to the same workspace';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER catalog_package_items_org BEFORE INSERT OR UPDATE ON public.catalog_package_items FOR EACH ROW EXECUTE FUNCTION public.check_catalog_package_item();

CREATE OR REPLACE FUNCTION public.save_catalog_package(_id uuid, _organization_id uuid, _name text, _description text, _items jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.catalog_packages; nid uuid;
BEGIN
  IF trim(_name) = '' THEN RAISE EXCEPTION 'Package name is required'; END IF;
  IF jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Add at least one service to the package'; END IF;
  IF _id IS NULL THEN
    IF NOT public.has_org_permission(_organization_id, 'catalogue', 'manage') THEN RAISE EXCEPTION 'You do not have permission to manage the catalogue'; END IF;
    INSERT INTO public.catalog_packages (organization_id, name, description, created_by)
    VALUES (_organization_id, trim(_name), nullif(trim(_description),''), auth.uid()) RETURNING * INTO p;
    nid := p.id;
  ELSE
    SELECT * INTO p FROM public.catalog_packages WHERE id = _id;
    IF p.id IS NULL THEN RAISE EXCEPTION 'Package not found'; END IF;
    IF NOT public.has_org_permission(p.organization_id, 'catalogue', 'manage') THEN RAISE EXCEPTION 'You do not have permission to manage the catalogue'; END IF;
    UPDATE public.catalog_packages SET name = trim(_name), description = nullif(trim(_description),'') WHERE id = _id;
    DELETE FROM public.catalog_package_items WHERE package_id = _id;
    nid := _id;
  END IF;
  INSERT INTO public.catalog_package_items (organization_id, package_id, catalog_item_id, quantity, sort_order)
  SELECT p.organization_id, nid, (i.v->>'catalog_item_id')::uuid, greatest((i.v->>'quantity')::numeric, 0.01), (i.ord - 1)::int
  FROM jsonb_array_elements(_items) WITH ORDINALITY i(v, ord);
  RETURN nid;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_catalog_package(uuid, uuid, text, text, jsonb) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_catalog_package(uuid, uuid, text, text, jsonb) TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.catalog_items, public.catalog_packages, public.catalog_package_items TO authenticated;
GRANT ALL ON public.catalog_items, public.catalog_packages, public.catalog_package_items TO service_role;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_package_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view catalog items" ON public.catalog_items FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'view'));
CREATE POLICY "create catalog items" ON public.catalog_items FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "edit catalog items" ON public.catalog_items FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'manage')) WITH CHECK (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "delete catalog items" ON public.catalog_items FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "view catalog packages" ON public.catalog_packages FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'view'));
CREATE POLICY "create catalog packages" ON public.catalog_packages FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "edit catalog packages" ON public.catalog_packages FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'manage')) WITH CHECK (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "delete catalog packages" ON public.catalog_packages FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "view catalog package items" ON public.catalog_package_items FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'view'));
CREATE POLICY "create catalog package items" ON public.catalog_package_items FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "edit catalog package items" ON public.catalog_package_items FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'manage')) WITH CHECK (public.has_org_permission(organization_id, 'catalogue', 'manage'));
CREATE POLICY "delete catalog package items" ON public.catalog_package_items FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'catalogue', 'manage'));