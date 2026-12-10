CREATE OR REPLACE FUNCTION public.check_event_child_org()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.events e WHERE e.id = NEW.event_id AND e.organization_id = NEW.organization_id) THEN
    RAISE EXCEPTION 'Event does not belong to this workspace';
  END IF;
  IF TG_TABLE_NAME = 'run_of_show_items' THEN
    IF (to_jsonb(NEW) ->> 'function_id') IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.event_functions f WHERE f.id = (to_jsonb(NEW) ->> 'function_id')::uuid AND f.event_id = NEW.event_id) THEN
      RAISE EXCEPTION 'Function does not belong to this event';
    END IF;
  END IF;
  RETURN NEW;
END $$;