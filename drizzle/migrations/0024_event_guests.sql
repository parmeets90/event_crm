CREATE TABLE public.event_guests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
 full_name text NOT NULL CHECK (length(trim(full_name)) > 0),
 phone text, email text,
 guest_group text,
 party_size integer NOT NULL DEFAULT 1 CHECK (party_size BETWEEN 1 AND 50),
 rsvp text NOT NULL DEFAULT 'invited' CHECK (rsvp IN ('invited','attending','maybe','declined')),
 dietary text,
 accommodation text,
 notes text,
 checked_in_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_guests TO authenticated;
GRANT ALL ON public.event_guests TO service_role;
ALTER TABLE public.event_guests ENABLE ROW LEVEL SECURITY;
CREATE POLICY guests_view ON public.event_guests FOR SELECT TO authenticated USING (public.has_org_permission(organization_id, 'events', 'view'));
CREATE POLICY guests_create ON public.event_guests FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY guests_edit ON public.event_guests FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit')) WITH CHECK (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE POLICY guests_delete ON public.event_guests FOR DELETE TO authenticated USING (public.has_org_permission(organization_id, 'events', 'edit'));
CREATE INDEX guests_org_idx ON public.event_guests(organization_id);
CREATE INDEX guests_event_idx ON public.event_guests(event_id, full_name);
CREATE TRIGGER guests_check_event BEFORE INSERT OR UPDATE ON public.event_guests FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE TRIGGER guests_updated BEFORE UPDATE ON public.event_guests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();