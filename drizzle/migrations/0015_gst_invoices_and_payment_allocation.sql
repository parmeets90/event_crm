CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invoice_number integer NOT NULL DEFAULT 0,
  title text NOT NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  event_id uuid REFERENCES public.events(id) ON DELETE RESTRICT,
  quotation_id uuid REFERENCES public.quotations(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','cancelled')),
  issue_date date NOT NULL DEFAULT current_date,
  due_date date,
  place_of_supply text,
  discount_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  terms text,
  notes text,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  taxable_amount numeric(14,2) NOT NULL DEFAULT 0,
  cgst numeric(14,2) NOT NULL DEFAULT 0,
  sgst numeric(14,2) NOT NULL DEFAULT 0,
  igst numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  internal_cost numeric(14,2) NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, invoice_number)
);
CREATE UNIQUE INDEX invoices_quotation_unique ON public.invoices (quotation_id) WHERE quotation_id IS NOT NULL;
CREATE INDEX invoices_org_status_idx ON public.invoices (organization_id, status);
CREATE INDEX invoices_event_idx ON public.invoices (event_id);
CREATE INDEX invoices_client_idx ON public.invoices (client_id);

CREATE TABLE public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  description text NOT NULL,
  sac_code text,
  quantity numeric(12,2) NOT NULL DEFAULT 1 CHECK (quantity >= 0),
  unit_price numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  unit_cost numeric(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  discount_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
  gst_rate numeric(5,2) NOT NULL DEFAULT 18 CHECK (gst_rate BETWEEN 0 AND 28)
);
CREATE INDEX invoice_items_invoice_idx ON public.invoice_items (invoice_id);
CREATE INDEX invoice_items_org_idx ON public.invoice_items (organization_id);

ALTER TABLE public.payments ADD COLUMN invoice_id uuid REFERENCES public.invoices(id) ON DELETE RESTRICT;
CREATE INDEX payments_invoice_idx ON public.payments (invoice_id);

CREATE TRIGGER invoices_number BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.assign_number('invoice_number');
CREATE TRIGGER invoices_touch BEFORE UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.check_invoice_links() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.clients WHERE id = NEW.client_id AND organization_id = NEW.organization_id)
     OR NEW.event_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.events WHERE id = NEW.event_id AND organization_id = NEW.organization_id)
     OR NEW.quotation_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.quotations WHERE id = NEW.quotation_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Linked record belongs to another workspace';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invoices_links BEFORE INSERT OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.check_invoice_links();

CREATE OR REPLACE FUNCTION public.guard_invoice() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.organization_id IS DISTINCT FROM OLD.organization_id OR NEW.invoice_number IS DISTINCT FROM OLD.invoice_number THEN
      RAISE EXCEPTION 'Invoice workspace and number cannot change';
    END IF;
    IF OLD.status = 'cancelled' THEN RAISE EXCEPTION 'Cancelled invoices cannot be changed'; END IF;
    IF OLD.status = 'issued' THEN
      IF (to_jsonb(NEW) - ARRAY['status','updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','updated_at']) THEN
        RAISE EXCEPTION 'Issued invoice details and totals are locked';
      END IF;
      IF NEW.status <> 'cancelled' THEN RAISE EXCEPTION 'An issued invoice can only be cancelled'; END IF;
      IF EXISTS (SELECT 1 FROM public.payments WHERE invoice_id = OLD.id) THEN
        RAISE EXCEPTION 'Unlink recorded payments before cancelling this invoice';
      END IF;
    END IF;
    IF OLD.status = 'draft' AND NEW.status NOT IN ('draft','issued','cancelled') THEN RAISE EXCEPTION 'Invalid invoice status'; END IF;
  END IF;
  IF NEW.status = 'issued' AND (length(trim(NEW.title)) = 0 OR NEW.client_id IS NULL OR NEW.event_id IS NULL OR NEW.due_date IS NULL OR NEW.total <= 0 OR NOT EXISTS (SELECT 1 FROM public.invoice_items WHERE invoice_id = NEW.id)) THEN
    RAISE EXCEPTION 'Client, event, due date and billable line items are required before issuing an invoice';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invoices_guard BEFORE INSERT OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.guard_invoice();

-- Mirrors src/lib/quote-math.ts; invoice lines are all billable.
CREATE OR REPLACE FUNCTION public.recalc_invoice(_invoice uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.invoices; org_state text; sub numeric := 0; disc numeric; factor numeric; tax numeric := 0; cost numeric := 0; intra boolean;
BEGIN
  SELECT * INTO inv FROM public.invoices WHERE id = _invoice;
  SELECT state_code INTO org_state FROM public.organization_settings WHERE organization_id = inv.organization_id;
  SELECT coalesce(sum(quantity*unit_price*(1-discount_percent/100)),0), coalesce(sum(quantity*unit_cost),0)
    INTO sub, cost FROM public.invoice_items WHERE invoice_id = _invoice;
  disc := least(inv.discount_amount, sub);
  factor := CASE WHEN sub > 0 THEN (sub - disc)/sub ELSE 0 END;
  SELECT coalesce(sum(quantity*unit_price*(1-discount_percent/100)*factor*gst_rate/100),0) INTO tax
    FROM public.invoice_items WHERE invoice_id = _invoice;
  intra := inv.place_of_supply IS NULL OR org_state IS NULL OR inv.place_of_supply = org_state;
  UPDATE public.invoices SET
    subtotal = round(sub,2), taxable_amount = round(sub - disc,2),
    cgst = CASE WHEN intra THEN round(tax/2,2) ELSE 0 END,
    sgst = CASE WHEN intra THEN round(tax/2,2) ELSE 0 END,
    igst = CASE WHEN intra THEN 0 ELSE round(tax,2) END,
    total = round(sub - disc,2) + CASE WHEN intra THEN 2*round(tax/2,2) ELSE round(tax,2) END,
    internal_cost = round(cost,2)
  WHERE id = _invoice;
END $$;
REVOKE EXECUTE ON FUNCTION public.recalc_invoice(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_invoice(_id uuid, _header jsonb, _items jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.invoices;
BEGIN
  SELECT * INTO inv FROM public.invoices WHERE id = _id;
  IF inv.id IS NULL THEN RAISE EXCEPTION 'Invoice not found'; END IF;
  IF NOT public.has_org_permission(inv.organization_id, 'finance', 'edit') THEN RAISE EXCEPTION 'You do not have permission to edit invoices'; END IF;
  IF inv.status <> 'draft' THEN RAISE EXCEPTION 'Only draft invoices can be edited'; END IF;
  UPDATE public.invoices SET
    title = coalesce(nullif(trim(_header->>'title'),''), title),
    client_id = nullif(_header->>'client_id','')::uuid,
    event_id = nullif(_header->>'event_id','')::uuid,
    issue_date = coalesce(nullif(_header->>'issue_date','')::date, issue_date),
    due_date = nullif(_header->>'due_date','')::date,
    place_of_supply = nullif(_header->>'place_of_supply',''),
    discount_amount = coalesce(nullif(_header->>'discount_amount','')::numeric, 0),
    terms = nullif(_header->>'terms',''),
    notes = nullif(_header->>'notes','')
  WHERE id = _id;
  DELETE FROM public.invoice_items WHERE invoice_id = _id;
  INSERT INTO public.invoice_items (organization_id, invoice_id, sort_order, description, sac_code, quantity, unit_price, unit_cost, discount_percent, gst_rate)
  SELECT inv.organization_id, _id, (i.ord - 1)::int, trim(i.v->>'description'), nullif(i.v->>'sac_code',''),
    coalesce((i.v->>'quantity')::numeric,1), coalesce((i.v->>'unit_price')::numeric,0), coalesce((i.v->>'unit_cost')::numeric,0),
    coalesce((i.v->>'discount_percent')::numeric,0), coalesce((i.v->>'gst_rate')::numeric,18)
  FROM jsonb_array_elements(_items) WITH ORDINALITY i(v, ord)
  WHERE coalesce(trim(i.v->>'description'),'') <> '';
  PERFORM public.recalc_invoice(_id);
  RETURN _id;
END $$;

CREATE OR REPLACE FUNCTION public.invoice_from_quotation(_quotation uuid) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE q public.quotations; nid uuid;
BEGIN
  SELECT * INTO q FROM public.quotations WHERE id = _quotation;
  IF q.id IS NULL OR NOT public.has_org_permission(q.organization_id, 'quotations', 'view') THEN RAISE EXCEPTION 'Quotation not found'; END IF;
  IF NOT public.has_org_permission(q.organization_id, 'finance', 'create') THEN RAISE EXCEPTION 'You do not have permission to create invoices'; END IF;
  IF q.status <> 'accepted' THEN RAISE EXCEPTION 'Only an accepted quotation can become an invoice'; END IF;
  IF EXISTS (SELECT 1 FROM public.invoices WHERE quotation_id = q.id) THEN RAISE EXCEPTION 'This quotation already has an invoice'; END IF;
  INSERT INTO public.invoices (organization_id, invoice_number, title, client_id, event_id, quotation_id, issue_date, due_date, place_of_supply, discount_amount, terms, notes, created_by)
  VALUES (q.organization_id, 0, q.title, q.client_id, q.event_id, q.id, current_date, current_date + 14, q.place_of_supply, q.discount_amount, q.terms, q.notes, auth.uid()) RETURNING id INTO nid;
  INSERT INTO public.invoice_items (organization_id, invoice_id, sort_order, description, sac_code, quantity, unit_price, unit_cost, discount_percent, gst_rate)
  SELECT organization_id, nid, sort_order, description, sac_code, quantity, unit_price, unit_cost, discount_percent, gst_rate
  FROM public.quotation_items WHERE quotation_id = q.id AND NOT is_optional;
  PERFORM public.recalc_invoice(nid);
  RETURN nid;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_invoice(uuid,jsonb,jsonb), public.invoice_from_quotation(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_invoice(uuid,jsonb,jsonb), public.invoice_from_quotation(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.check_payment_event() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events WHERE id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'The event belongs to another workspace';
  END IF;
  IF NEW.milestone_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.payment_milestones WHERE id = NEW.milestone_id AND event_id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'The payment milestone must belong to the same event and workspace';
  END IF;
  IF NEW.invoice_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.invoices WHERE id = NEW.invoice_id AND event_id = NEW.event_id AND organization_id = NEW.organization_id AND status = 'issued') THEN
    RAISE EXCEPTION 'The invoice must be issued and belong to the same event and workspace';
  END IF;
  RETURN NEW;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.invoices TO authenticated;
GRANT ALL ON public.invoices TO service_role;
GRANT SELECT ON public.invoice_items TO authenticated;
GRANT ALL ON public.invoice_items TO service_role;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY invoices_view ON public.invoices FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'finance','view'));
CREATE POLICY invoices_create ON public.invoices FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'finance','create') AND status = 'draft');
CREATE POLICY invoices_edit ON public.invoices FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'finance','edit')) WITH CHECK (public.has_org_permission(organization_id,'finance','edit'));
CREATE POLICY invoices_delete ON public.invoices FOR DELETE TO authenticated USING (public.has_org_permission(organization_id,'finance','delete') AND status = 'draft');
CREATE POLICY invoice_items_view ON public.invoice_items FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'finance','view'));
COMMENT ON COLUMN public.payments.invoice_id IS 'Optional allocation of a manually recorded receipt to an issued invoice in the same event.';