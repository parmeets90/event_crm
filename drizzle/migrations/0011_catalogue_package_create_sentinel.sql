CREATE OR REPLACE FUNCTION public.save_catalog_package(_id uuid, _organization_id uuid, _name text, _description text, _items jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.catalog_packages; nid uuid;
BEGIN
  IF trim(_name) = '' THEN RAISE EXCEPTION 'Package name is required'; END IF;
  IF jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Add at least one service to the package'; END IF;
  IF _id IS NULL OR _id = '00000000-0000-0000-0000-000000000000' THEN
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