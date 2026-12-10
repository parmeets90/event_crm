INSERT INTO public.permissions (module, action)
SELECT 'quotations', a FROM unnest(array['view','create','edit','delete','approve','export','assign','manage']) a ON CONFLICT DO NOTHING;
INSERT INTO public.role_permissions (organization_id, role, module, action)
SELECT null, r::public.org_role, 'quotations', a FROM (VALUES
  ('branch_manager', array['view','create','edit','delete','approve','export']),
  ('sales_manager', array['view','create','edit','delete','approve','export']),
  ('sales_executive', array['view','create','edit']),
  ('accountant', array['view','export']),
  ('event_manager', array['view'])
) d(r, acts), unnest(d.acts) a;

CREATE TABLE public.quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quotation_number integer NOT NULL DEFAULT 0,
  version integer NOT NULL DEFAULT 1,
  title text NOT NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','accepted','rejected','superseded')),
  issue_date date NOT NULL DEFAULT current_date,
  valid_until date,
  place_of_supply text,
  discount_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  advance_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (advance_percent BETWEEN 0 AND 100),
  terms text,
  notes text,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  taxable_amount numeric(14,2) NOT NULL DEFAULT 0,
  cgst numeric(14,2) NOT NULL DEFAULT 0,
  sgst numeric(14,2) NOT NULL DEFAULT 0,
  igst numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  internal_cost numeric(14,2) NOT NULL DEFAULT 0,
  responded_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, quotation_number, version)
);
CREATE INDEX ON public.quotations (organization_id, status);

CREATE TABLE public.quotation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  quotation_id uuid NOT NULL REFERENCES public.quotations(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  description text NOT NULL,
  sac_code text,
  quantity numeric(12,2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  unit_cost numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  discount_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  gst_rate numeric(5,2) NOT NULL DEFAULT 18 CHECK (gst_rate BETWEEN 0 AND 28),
  is_optional boolean NOT NULL DEFAULT false
);
CREATE INDEX ON public.quotation_items (quotation_id);

CREATE OR REPLACE FUNCTION public.assign_quotation_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.quotation_number = 0 THEN
    PERFORM pg_advisory_xact_lock(hashtext('quotations' || NEW.organization_id::text));
    SELECT coalesce(max(quotation_number),0)+1 INTO NEW.quotation_number FROM public.quotations WHERE organization_id = NEW.organization_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER quotations_no BEFORE INSERT ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.assign_quotation_number();
CREATE TRIGGER quotations_touch BEFORE UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.check_quotation_links() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.clients WHERE id = NEW.client_id AND organization_id = NEW.organization_id)
     OR NEW.lead_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.leads WHERE id = NEW.lead_id AND organization_id = NEW.organization_id)
     OR NEW.event_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.events WHERE id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Linked record belongs to another workspace';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER quotations_links BEFORE INSERT OR UPDATE ON public.quotations FOR EACH ROW EXECUTE FUNCTION public.check_quotation_links();

-- Recalculate stored totals from lines. Mirrors src/lib/quote-math.ts.
CREATE OR REPLACE FUNCTION public.recalc_quotation(_q uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE q public.quotations; org_state text; sub numeric := 0; disc numeric; factor numeric; tax numeric := 0; cost numeric := 0; intra boolean;
BEGIN
  SELECT * INTO q FROM public.quotations WHERE id = _q;
  SELECT state_code INTO org_state FROM public.organization_settings WHERE organization_id = q.organization_id;
  SELECT coalesce(sum(quantity*unit_price*(1-discount_percent/100)),0), coalesce(sum(quantity*unit_cost),0)
    INTO sub, cost FROM public.quotation_items WHERE quotation_id = _q AND NOT is_optional;
  disc := least(q.discount_amount, sub);
  factor := CASE WHEN sub > 0 THEN (sub - disc)/sub ELSE 0 END;
  SELECT coalesce(sum(quantity*unit_price*(1-discount_percent/100)*factor*gst_rate/100),0) INTO tax
    FROM public.quotation_items WHERE quotation_id = _q AND NOT is_optional;
  intra := q.place_of_supply IS NULL OR org_state IS NULL OR q.place_of_supply = org_state;
  UPDATE public.quotations SET
    subtotal = round(sub,2), taxable_amount = round(sub - disc,2),
    cgst = CASE WHEN intra THEN round(tax/2,2) ELSE 0 END,
    sgst = CASE WHEN intra THEN round(tax/2,2) ELSE 0 END,
    igst = CASE WHEN intra THEN 0 ELSE round(tax,2) END,
    total = round(sub - disc,2) + CASE WHEN intra THEN 2*round(tax/2,2) ELSE round(tax,2) END,
    internal_cost = round(cost,2)
  WHERE id = _q;
END $$;
REVOKE EXECUTE ON FUNCTION public.recalc_quotation(uuid) FROM public, anon, authenticated;

-- Save header + replace lines in one transaction.
CREATE OR REPLACE FUNCTION public.save_quotation(_id uuid, _header jsonb, _items jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE q public.quotations;
BEGIN
  SELECT * INTO q FROM public.quotations WHERE id = _id;
  IF q.id IS NULL THEN RAISE EXCEPTION 'Quotation not found'; END IF;
  IF NOT public.has_org_permission(q.organization_id, 'quotations', 'edit') THEN RAISE EXCEPTION 'You do not have permission to edit quotations'; END IF;
  IF q.status NOT IN ('draft','sent') THEN RAISE EXCEPTION 'Only draft or sent quotations can be edited — create a new version instead'; END IF;
  UPDATE public.quotations SET
    title = coalesce(nullif(trim(_header->>'title'),''), title),
    client_id = nullif(_header->>'client_id','')::uuid,
    event_id = nullif(_header->>'event_id','')::uuid,
    issue_date = coalesce(nullif(_header->>'issue_date','')::date, issue_date),
    valid_until = nullif(_header->>'valid_until','')::date,
    place_of_supply = nullif(_header->>'place_of_supply',''),
    discount_amount = coalesce(nullif(_header->>'discount_amount','')::numeric, 0),
    advance_percent = coalesce(nullif(_header->>'advance_percent','')::numeric, 0),
    terms = nullif(_header->>'terms',''),
    notes = nullif(_header->>'notes','')
  WHERE id = _id;
  DELETE FROM public.quotation_items WHERE quotation_id = _id;
  INSERT INTO public.quotation_items (organization_id, quotation_id, sort_order, description, sac_code, quantity, unit_price, unit_cost, discount_percent, gst_rate, is_optional)
  SELECT q.organization_id, _id, (i.ord - 1)::int, trim(i.v->>'description'), nullif(i.v->>'sac_code',''),
    coalesce((i.v->>'quantity')::numeric,1), coalesce((i.v->>'unit_price')::numeric,0), coalesce((i.v->>'unit_cost')::numeric,0),
    coalesce((i.v->>'discount_percent')::numeric,0), coalesce((i.v->>'gst_rate')::numeric,18), coalesce((i.v->>'is_optional')::boolean,false)
  FROM jsonb_array_elements(_items) WITH ORDINALITY i(v, ord)
  WHERE coalesce(trim(i.v->>'description'),'') <> '';
  PERFORM public.recalc_quotation(_id);
  RETURN _id;
END $$;

-- Copy into a new version; the old one becomes superseded.
CREATE OR REPLACE FUNCTION public.new_quotation_version(_id uuid) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE q public.quotations; nid uuid; nv int;
BEGIN
  SELECT * INTO q FROM public.quotations WHERE id = _id;
  IF q.id IS NULL THEN RAISE EXCEPTION 'Quotation not found'; END IF;
  IF NOT public.has_org_permission(q.organization_id, 'quotations', 'create') THEN RAISE EXCEPTION 'You do not have permission to create quotations'; END IF;
  SELECT max(version)+1 INTO nv FROM public.quotations WHERE organization_id = q.organization_id AND quotation_number = q.quotation_number;
  INSERT INTO public.quotations (organization_id, quotation_number, version, title, client_id, lead_id, event_id, issue_date, valid_until, place_of_supply, discount_amount, advance_percent, terms, notes, created_by)
  VALUES (q.organization_id, q.quotation_number, nv, q.title, q.client_id, q.lead_id, q.event_id, current_date, q.valid_until, q.place_of_supply, q.discount_amount, q.advance_percent, q.terms, q.notes, auth.uid())
  RETURNING id INTO nid;
  INSERT INTO public.quotation_items (organization_id, quotation_id, sort_order, description, sac_code, quantity, unit_price, unit_cost, discount_percent, gst_rate, is_optional)
  SELECT organization_id, nid, sort_order, description, sac_code, quantity, unit_price, unit_cost, discount_percent, gst_rate, is_optional FROM public.quotation_items WHERE quotation_id = _id;
  UPDATE public.quotations SET status = 'superseded' WHERE organization_id = q.organization_id AND quotation_number = q.quotation_number AND id <> nid AND status IN ('draft','sent');
  PERFORM public.recalc_quotation(nid);
  RETURN nid;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_quotation(uuid, jsonb, jsonb), public.new_quotation_version(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_quotation(uuid, jsonb, jsonb), public.new_quotation_version(uuid) TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.quotations, public.quotation_items TO authenticated;
GRANT ALL ON public.quotations, public.quotation_items TO service_role;
ALTER TABLE public.quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quotation_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "view quotations" ON public.quotations FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'quotations', 'view'));
CREATE POLICY "create quotations" ON public.quotations FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'quotations', 'create'));
CREATE POLICY "edit quotations" ON public.quotations FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'quotations', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'quotations', 'edit'));
CREATE POLICY "delete quotations" ON public.quotations FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'quotations', 'delete'));

CREATE POLICY "view quotation items" ON public.quotation_items FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'quotations', 'view'));
CREATE POLICY "write quotation items" ON public.quotation_items FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'quotations', 'edit') AND EXISTS (SELECT 1 FROM public.quotations q WHERE q.id = quotation_id AND q.organization_id = quotation_items.organization_id));
CREATE POLICY "delete quotation items" ON public.quotation_items FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'quotations', 'edit'));