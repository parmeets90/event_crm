CREATE TABLE public.contracts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 organization_id uuid NOT NULL REFERENCES public.organizations(id),
 event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE RESTRICT,
 contract_number integer NOT NULL DEFAULT 0,
 title text NOT NULL DEFAULT 'Event service agreement',
 status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','signed','cancelled')),
 issue_date date NOT NULL DEFAULT CURRENT_DATE,
 provider_name text NOT NULL DEFAULT '',
 client_name text NOT NULL DEFAULT '',
 event_name text NOT NULL DEFAULT '',
 event_date date,
 venue text,
 scope text NOT NULL DEFAULT '',
 terms text NOT NULL DEFAULT '',
 agreement_amount numeric(14,2) NOT NULL DEFAULT 0 CHECK (agreement_amount >= 0),
 signed_by text,
 signed_on date,
 signature_reference text,
 created_by uuid REFERENCES public.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(organization_id, contract_number),
 CONSTRAINT contracts_signed_record CHECK (status <> 'signed' OR (length(trim(coalesce(signed_by,''))) > 0 AND signed_on IS NOT NULL AND length(trim(coalesce(signature_reference,''))) > 0))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.contracts TO authenticated;
GRANT ALL ON public.contracts TO service_role;
ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;
CREATE POLICY contracts_view ON public.contracts FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'documents','view'));
CREATE POLICY contracts_create ON public.contracts FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'documents','create') AND status='draft');
CREATE POLICY contracts_edit ON public.contracts FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'documents','edit')) WITH CHECK (public.has_org_permission(organization_id,'documents','edit'));
CREATE POLICY contracts_delete ON public.contracts FOR DELETE TO authenticated USING (public.has_org_permission(organization_id,'documents','delete') AND status='draft');
CREATE INDEX contracts_event_idx ON public.contracts(event_id);
CREATE INDEX contracts_creator_idx ON public.contracts(created_by);
CREATE TRIGGER contracts_number BEFORE INSERT ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.assign_number('contract_number');
CREATE TRIGGER contracts_event_check BEFORE INSERT OR UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.check_event_child_org();
CREATE OR REPLACE FUNCTION public.guard_contract() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.organization_id IS DISTINCT FROM OLD.organization_id OR NEW.contract_number IS DISTINCT FROM OLD.contract_number THEN RAISE EXCEPTION 'Contract workspace and number cannot change'; END IF;
  IF OLD.status IN ('signed','cancelled') THEN RAISE EXCEPTION 'Signed or cancelled contracts cannot be changed'; END IF;
  IF OLD.status='issued' THEN
   IF (to_jsonb(NEW) - ARRAY['status','signed_by','signed_on','signature_reference','updated_at']) IS DISTINCT FROM (to_jsonb(OLD) - ARRAY['status','signed_by','signed_on','signature_reference','updated_at']) THEN RAISE EXCEPTION 'Issued contract terms are locked'; END IF;
   IF NEW.status NOT IN ('signed','cancelled') THEN RAISE EXCEPTION 'An issued contract can only be signed or cancelled'; END IF;
  END IF;
  IF OLD.status='draft' AND NEW.status='signed' THEN RAISE EXCEPTION 'Issue the contract before recording signing'; END IF;
 END IF;
 IF NEW.status='issued' AND (length(trim(NEW.client_name))=0 OR length(trim(NEW.scope))=0 OR length(trim(NEW.terms))=0 OR length(trim(NEW.title))=0) THEN RAISE EXCEPTION 'Client, title, scope and terms are required before issue'; END IF;
 IF TG_OP='INSERT' OR (TG_OP='UPDATE' AND OLD.status='draft') THEN
  SELECT name INTO NEW.provider_name FROM public.organizations WHERE id=NEW.organization_id;
  SELECT name,start_date,venue INTO NEW.event_name,NEW.event_date,NEW.venue FROM public.events WHERE id=NEW.event_id AND organization_id=NEW.organization_id;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER contracts_guard BEFORE INSERT OR UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.guard_contract();
CREATE TRIGGER contracts_updated BEFORE UPDATE ON public.contracts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();