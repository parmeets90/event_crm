
alter table public.lead_activities add constraint lead_activities_actor_id_fkey foreign key (actor_id) references public.profiles(id) on delete set null;
alter table public.activity_logs add constraint activity_logs_actor_id_fkey foreign key (actor_id) references public.profiles(id) on delete set null;
drop function public.convert_lead(uuid, uuid, boolean);
create or replace function public.convert_lead(_lead uuid, _create_event boolean, _client uuid default null) returns uuid language plpgsql security invoker set search_path = public as $$
declare l public.leads; cid uuid := _client;
begin
  select * into l from public.leads where id = _lead;
  if not found then raise exception 'Lead not found'; end if;
  if cid is null then
    insert into public.clients (organization_id, client_number, full_name, company_name, phone, whatsapp, email, client_type, created_by)
    values (l.organization_id, 0, l.contact_name, l.company_name, l.phone, l.whatsapp, l.email, case when l.company_name is null then 'individual' else 'company' end, auth.uid())
    returning id into cid;
  end if;
  update public.leads set client_id = cid, stage = 'won' where id = _lead;
  if _create_event and l.event_date is not null then
    insert into public.events (organization_id, event_number, name, client_id, lead_id, category, start_date, end_date, location, guest_count, estimated_revenue, status, created_by)
    values (l.organization_id, 0, coalesce(l.event_title, l.contact_name || ' event'), cid, l.id, l.event_category, l.event_date, l.event_date, l.event_location, l.guest_count, coalesce(l.budget_max, 0), 'confirmed', auth.uid());
  end if;
  return cid;
end $$;
revoke execute on function public.convert_lead(uuid, boolean, uuid) from public, anon;
grant execute on function public.convert_lead(uuid, boolean, uuid) to authenticated;
