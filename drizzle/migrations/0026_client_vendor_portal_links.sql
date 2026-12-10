CREATE TABLE public.portal_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('client','vendor')),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  vendor_booking_id uuid REFERENCES public.vendor_bookings(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(24),'hex'),
  label text,
  expires_at date,
  revoked_at timestamptz,
  last_viewed_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((kind = 'vendor') = (vendor_booking_id IS NOT NULL))
);
CREATE INDEX portal_links_org_idx ON public.portal_links(organization_id);
CREATE INDEX portal_links_event_idx ON public.portal_links(event_id);
CREATE INDEX portal_links_booking_idx ON public.portal_links(vendor_booking_id);
ALTER TABLE public.portal_links ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.portal_links TO authenticated;
CREATE POLICY portal_links_select ON public.portal_links FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'events','view'));
CREATE POLICY portal_links_insert ON public.portal_links FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'events','edit'));
CREATE POLICY portal_links_update ON public.portal_links FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'events','edit')) WITH CHECK (public.has_org_permission(organization_id,'events','edit'));
CREATE POLICY portal_links_delete ON public.portal_links FOR DELETE TO authenticated USING (public.has_org_permission(organization_id,'events','edit'));

CREATE OR REPLACE FUNCTION public.check_portal_link() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.organization_id <> OLD.organization_id OR NEW.token <> OLD.token OR NEW.event_id <> OLD.event_id) THEN
    RAISE EXCEPTION 'Portal link details cannot be changed';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM events WHERE id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Event not found in this workspace';
  END IF;
  IF NEW.vendor_booking_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM vendor_bookings WHERE id = NEW.vendor_booking_id AND event_id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Vendor booking not found for this event';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER portal_links_check BEFORE INSERT OR UPDATE ON public.portal_links FOR EACH ROW EXECUTE FUNCTION public.check_portal_link();

CREATE OR REPLACE FUNCTION public.get_portal(_token text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l portal_links; e events; r jsonb;
BEGIN
  IF _token IS NULL OR length(_token) < 32 THEN RETURN NULL; END IF;
  SELECT * INTO l FROM portal_links WHERE token = _token AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at >= current_date);
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE portal_links SET last_viewed_at = now() WHERE id = l.id;
  SELECT * INTO e FROM events WHERE id = l.event_id;
  r := jsonb_build_object(
    'kind', l.kind,
    'business', (SELECT jsonb_build_object('name', o.name, 'email', o.email, 'phone', o.phone, 'city', o.city) FROM organizations o WHERE o.id = l.organization_id),
    'event', jsonb_build_object('name', e.name, 'start_date', e.start_date, 'end_date', e.end_date, 'venue', e.venue, 'location', e.location, 'status', e.status, 'guest_count', e.guest_count),
    'functions', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', f.name, 'date', f.function_date, 'start_time', f.start_time, 'end_time', f.end_time, 'venue', f.venue) ORDER BY f.function_date, f.start_time) FROM event_functions f WHERE f.event_id = e.id), '[]'::jsonb));
  IF l.kind = 'client' THEN
    r := r || jsonb_build_object(
      'client', (SELECT c.full_name FROM clients c WHERE c.id = e.client_id),
      'quotations', COALESCE((SELECT jsonb_agg(jsonb_build_object('number', q.quotation_number, 'version', q.version, 'title', q.title, 'status', q.status, 'issue_date', q.issue_date, 'total', q.total) ORDER BY q.quotation_number, q.version) FROM quotations q WHERE q.event_id = e.id AND q.status IN ('sent','accepted')), '[]'::jsonb),
      'invoices', COALESCE((SELECT jsonb_agg(jsonb_build_object('number', i.invoice_number, 'title', i.title, 'issue_date', i.issue_date, 'due_date', i.due_date, 'total', i.total, 'paid', COALESCE((SELECT sum(p.amount) FROM payments p WHERE p.invoice_id = i.id), 0)) ORDER BY i.invoice_number) FROM invoices i WHERE i.event_id = e.id AND i.status = 'issued'), '[]'::jsonb),
      'milestones', COALESCE((SELECT jsonb_agg(jsonb_build_object('title', m.title, 'due_date', m.due_date, 'amount', m.amount) ORDER BY m.sort_order, m.due_date) FROM payment_milestones m WHERE m.event_id = e.id), '[]'::jsonb),
      'payments', COALESCE((SELECT jsonb_agg(jsonb_build_object('date', p.payment_date, 'amount', p.amount, 'method', p.method) ORDER BY p.payment_date) FROM payments p WHERE p.event_id = e.id), '[]'::jsonb));
  ELSE
    r := r || jsonb_build_object('booking', (SELECT jsonb_build_object('vendor', v.name, 'service', b.service, 'start_date', b.start_date, 'end_date', b.end_date, 'amount', b.amount, 'status', b.status) FROM vendor_bookings b JOIN vendors v ON v.id = b.vendor_id WHERE b.id = l.vendor_booking_id));
  END IF;
  RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.get_portal(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_portal(text) TO anon, authenticated;