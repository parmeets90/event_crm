CREATE TABLE public.vendors (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 name text NOT NULL CHECK (length(trim(name)) > 0),
 category text NOT NULL DEFAULT 'other',
 contact_person text, phone text, email text, city text, gstin text,
 rating smallint CHECK (rating BETWEEN 1 AND 5),
 notes text,
 is_active boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.vendor_bookings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 vendor_id uuid NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
 service text NOT NULL CHECK (length(trim(service)) > 0),
 start_date date, end_date date,
 amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
 status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','completed','cancelled')),
 notes text,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendors, public.vendor_bookings TO authenticated;
GRANT ALL ON public.vendors, public.vendor_bookings TO service_role;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY vendors_view ON public.vendors FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'vendors', 'view'));
CREATE POLICY vendors_create ON public.vendors FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'vendors', 'create'));
CREATE POLICY vendors_edit ON public.vendors FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'vendors', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'vendors', 'edit'));
CREATE POLICY vendors_delete ON public.vendors FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'vendors', 'delete'));
CREATE POLICY vb_view ON public.vendor_bookings FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'vendors', 'view'));
CREATE POLICY vb_create ON public.vendor_bookings FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'vendors', 'create'));
CREATE POLICY vb_edit ON public.vendor_bookings FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'vendors', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'vendors', 'edit'));
CREATE POLICY vb_delete ON public.vendor_bookings FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'vendors', 'delete'));
CREATE INDEX vendors_org_idx ON public.vendors(organization_id, name);
CREATE INDEX vb_org_idx ON public.vendor_bookings(organization_id);
CREATE INDEX vb_vendor_idx ON public.vendor_bookings(vendor_id);
CREATE INDEX vb_event_idx ON public.vendor_bookings(event_id);
CREATE OR REPLACE FUNCTION public.check_vendor_booking_vendor() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.vendors v WHERE v.id = NEW.vendor_id AND v.organization_id = NEW.organization_id) THEN
  RAISE EXCEPTION 'Vendor belongs to another workspace';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER vb_check_event BEFORE INSERT OR UPDATE ON public.vendor_bookings FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE TRIGGER vb_check_vendor BEFORE INSERT OR UPDATE ON public.vendor_bookings FOR EACH ROW EXECUTE FUNCTION public.check_vendor_booking_vendor();
CREATE TRIGGER vendors_updated BEFORE UPDATE ON public.vendors FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER vb_updated BEFORE UPDATE ON public.vendor_bookings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();