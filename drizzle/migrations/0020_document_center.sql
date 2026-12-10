CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (length(trim(title)) > 0),
  category text NOT NULL DEFAULT 'other',
  event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  file_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text,
  size_bytes bigint NOT NULL DEFAULT 0,
  notes text,
  uploaded_by uuid REFERENCES public.profiles(id) DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documents_path_in_org CHECK (split_part(file_path,'/',1) = organization_id::text)
);
CREATE INDEX documents_org_idx ON public.documents(organization_id, created_at DESC);
CREATE INDEX documents_event_idx ON public.documents(event_id);
CREATE INDEX documents_client_idx ON public.documents(client_id);

CREATE OR REPLACE FUNCTION public.check_document_links() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.event_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM events WHERE id = NEW.event_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Event belongs to another workspace';
  END IF;
  IF NEW.client_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM clients WHERE id = NEW.client_id AND organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Client belongs to another workspace';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.organization_id <> OLD.organization_id OR NEW.file_path <> OLD.file_path) THEN
    RAISE EXCEPTION 'A document file cannot be moved';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER documents_check_links BEFORE INSERT OR UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.check_document_links();
CREATE TRIGGER documents_touch BEFORE UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY documents_view ON public.documents FOR SELECT TO authenticated USING (public.has_org_permission(organization_id,'documents','view'));
CREATE POLICY documents_create ON public.documents FOR INSERT TO authenticated WITH CHECK (public.has_org_permission(organization_id,'documents','create'));
CREATE POLICY documents_edit ON public.documents FOR UPDATE TO authenticated USING (public.has_org_permission(organization_id,'documents','edit')) WITH CHECK (public.has_org_permission(organization_id,'documents','edit'));
CREATE POLICY documents_delete ON public.documents FOR DELETE TO authenticated USING (public.has_org_permission(organization_id,'documents','delete'));

CREATE POLICY org_documents_read ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'org-documents' AND public.has_org_permission(((storage.foldername(name))[1])::uuid, 'documents', 'view'));
CREATE POLICY org_documents_upload ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'org-documents' AND public.has_org_permission(((storage.foldername(name))[1])::uuid, 'documents', 'create'));
CREATE POLICY org_documents_remove ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'org-documents' AND public.has_org_permission(((storage.foldername(name))[1])::uuid, 'documents', 'delete'));