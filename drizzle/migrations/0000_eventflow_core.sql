
-- ========== ENUMS ==========
create type public.app_role as enum ('super_admin');
create type public.org_role as enum ('owner','admin','branch_manager','event_manager','sales_manager','sales_executive','accountant','inventory_manager','vendor_manager','hr_manager','coordinator','staff');
create type public.lead_stage as enum ('new','contacted','qualified','consultation','proposal_prep','proposal_sent','negotiation','won','lost','on_hold');
create type public.lead_priority as enum ('low','medium','high','urgent');
create type public.event_status as enum ('draft','planning','awaiting_approval','confirmed','in_preparation','ready','in_progress','completed','on_hold','cancelled','archived');
create type public.task_status as enum ('todo','in_progress','under_review','blocked','completed','cancelled');

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

-- ========== PROFILES ==========
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- platform roles
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id uuid, _role app_role) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = auth.uid());

-- ========== SAAS PLANS ==========
create table public.subscription_plans (
  id text primary key,
  name text not null,
  price_monthly numeric(12,2) not null default 0,
  max_users int,
  features text[] not null default '{}',
  sort_order int not null default 0
);
grant select on public.subscription_plans to authenticated;
grant all on public.subscription_plans to service_role;
alter table public.subscription_plans enable row level security;
create policy "plans readable" on public.subscription_plans for select to authenticated using (true);
insert into public.subscription_plans (id,name,price_monthly,max_users,features,sort_order) values
 ('starter','Starter',0,3,'{crm,leads,clients,events,tasks,basic_reports}',1),
 ('professional','Professional',4999,10,'{crm,leads,clients,events,tasks,basic_reports,quotations,finance,vendors,inventory}',2),
 ('business','Business',9999,30,'{crm,leads,clients,events,tasks,basic_reports,quotations,finance,vendors,inventory,automation,client_portal,staff,advanced_reports,ai}',3),
 ('enterprise','Enterprise',24999,null,'{crm,leads,clients,events,tasks,basic_reports,quotations,finance,vendors,inventory,automation,client_portal,staff,advanced_reports,ai,multi_branch,white_label,custom_permissions}',4);

-- ========== ORGANIZATIONS ==========
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  business_category text not null default 'event_management',
  logo_path text,
  email text, phone text, website text,
  address_line text, city text, state text, postal_code text, country text not null default 'India',
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role org_role not null default 'staff',
  branch_id uuid,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
create index on public.organization_members(user_id);

create table public.organization_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  currency text not null default 'INR',
  timezone text not null default 'Asia/Kolkata',
  financial_year_start_month int not null default 4 check (financial_year_start_month between 1 and 12),
  gst_registered boolean not null default false,
  gstin text,
  state_code text,
  invoice_prefix text not null default 'INV',
  quotation_prefix text not null default 'QT',
  brand_color text,
  enabled_modules text[] not null default '{crm,events,tasks}',
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  city text, address text, phone text,
  is_head_office boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.organization_members add constraint om_branch_fk foreign key (branch_id) references public.branches(id) on delete set null;

create table public.subscriptions (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan_id text not null references public.subscription_plans(id) default 'starter',
  status text not null default 'trialing',
  trial_ends_at timestamptz default now() + interval '14 days',
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role org_role not null default 'staff',
  invited_by uuid not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);

-- permissions
create table public.permissions (
  module text not null,
  action text not null,
  primary key (module, action)
);
create table public.role_permissions (
  organization_id uuid references public.organizations(id) on delete cascade,
  role org_role not null,
  module text not null,
  action text not null,
  unique nulls not distinct (organization_id, role, module, action)
);

-- helper functions
create or replace function public.is_org_member(_org uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.organization_members where organization_id = _org and user_id = auth.uid() and status = 'active') $$;

create or replace function public.org_role_of(_org uuid) returns org_role language sql stable security definer set search_path = public as $$
  select role from public.organization_members where organization_id = _org and user_id = auth.uid() and status = 'active' $$;

create or replace function public.has_org_permission(_org uuid, _module text, _action text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = _org and m.user_id = auth.uid() and m.status = 'active'
      and (m.role in ('owner','admin') or exists (
        select 1 from public.role_permissions rp
        where rp.role = m.role and rp.module = _module and rp.action = _action
          and (rp.organization_id = _org or (rp.organization_id is null and not exists (
            select 1 from public.role_permissions o where o.organization_id = _org and o.role = m.role)))
      ))
  ) $$;

revoke execute on function public.is_org_member(uuid) from public, anon;
revoke execute on function public.org_role_of(uuid) from public, anon;
revoke execute on function public.has_org_permission(uuid,text,text) from public, anon;
grant execute on function public.is_org_member(uuid), public.org_role_of(uuid), public.has_org_permission(uuid,text,text) to authenticated, service_role;

-- seed permission catalogue & defaults
insert into public.permissions (module, action)
select m, a from unnest(array['dashboard','leads','clients','events','tasks','finance','inventory','vendors','staff','documents','reports','settings','team']) m,
  unnest(array['view','create','edit','delete','approve','export','assign','manage']) a;

insert into public.role_permissions (organization_id, role, module, action)
select null, r::org_role, m, a from (values
  ('branch_manager', array['dashboard','leads','clients','events','tasks','finance','inventory','vendors','staff','documents','reports','team'], array['view','create','edit','delete','approve','export','assign']),
  ('event_manager', array['dashboard','clients','events','tasks','vendors','inventory','documents'], array['view','create','edit','assign']),
  ('sales_manager', array['dashboard','leads','clients','tasks','reports'], array['view','create','edit','delete','export','assign']),
  ('sales_executive', array['dashboard','leads','clients','tasks'], array['view','create','edit']),
  ('accountant', array['dashboard','finance','clients','vendors','reports'], array['view','create','edit','approve','export']),
  ('inventory_manager', array['dashboard','inventory','events'], array['view','create','edit','delete']),
  ('vendor_manager', array['dashboard','vendors','events'], array['view','create','edit']),
  ('hr_manager', array['dashboard','staff','team'], array['view','create','edit']),
  ('coordinator', array['dashboard','events','tasks','clients'], array['view','create','edit']),
  ('staff', array['dashboard','events','tasks'], array['view'])
) as d(r, mods, acts), unnest(d.mods) m, unnest(d.acts) a;
insert into public.role_permissions (organization_id, role, module, action) values (null,'staff','tasks','edit');

-- grants
grant select, insert, update, delete on public.organizations, public.organization_members, public.organization_settings, public.branches, public.invitations to authenticated;
grant select on public.subscriptions, public.permissions, public.role_permissions to authenticated;
grant insert, update, delete on public.role_permissions to authenticated;
grant all on public.organizations, public.organization_members, public.organization_settings, public.branches, public.subscriptions, public.invitations, public.permissions, public.role_permissions to service_role;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_settings enable row level security;
alter table public.branches enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invitations enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;

-- profiles: self + co-members
create policy "profile self" on public.profiles for select to authenticated using (
  id = auth.uid() or exists (select 1 from public.organization_members a join public.organization_members b on a.organization_id = b.organization_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy "profile insert self" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profile update self" on public.profiles for update to authenticated using (id = auth.uid());

create policy "org read" on public.organizations for select to authenticated using (public.is_org_member(id));
create policy "org update" on public.organizations for update to authenticated using (public.has_org_permission(id,'settings','manage'));

create policy "members read" on public.organization_members for select to authenticated using (public.is_org_member(organization_id));
create policy "members manage" on public.organization_members for update to authenticated using (public.has_org_permission(organization_id,'team','manage') and role <> 'owner');
create policy "members remove" on public.organization_members for delete to authenticated using (public.has_org_permission(organization_id,'team','manage') and role <> 'owner');

create policy "settings read" on public.organization_settings for select to authenticated using (public.is_org_member(organization_id));
create policy "settings update" on public.organization_settings for update to authenticated using (public.has_org_permission(organization_id,'settings','manage'));

create policy "branches read" on public.branches for select to authenticated using (public.is_org_member(organization_id));
create policy "branches write" on public.branches for insert to authenticated with check (public.has_org_permission(organization_id,'settings','manage'));
create policy "branches update" on public.branches for update to authenticated using (public.has_org_permission(organization_id,'settings','manage'));
create policy "branches delete" on public.branches for delete to authenticated using (public.has_org_permission(organization_id,'settings','manage'));

create policy "sub read" on public.subscriptions for select to authenticated using (public.is_org_member(organization_id));

create policy "inv read" on public.invitations for select to authenticated using (public.has_org_permission(organization_id,'team','manage') or lower(email) = lower(auth.jwt()->>'email'));
create policy "inv create" on public.invitations for insert to authenticated with check (public.has_org_permission(organization_id,'team','manage') and invited_by = auth.uid() and role <> 'owner');
create policy "inv delete" on public.invitations for delete to authenticated using (public.has_org_permission(organization_id,'team','manage'));

create policy "perm catalogue" on public.permissions for select to authenticated using (true);
create policy "rp read" on public.role_permissions for select to authenticated using (organization_id is null or public.is_org_member(organization_id));
create policy "rp write" on public.role_permissions for insert to authenticated with check (organization_id is not null and public.has_org_permission(organization_id,'settings','manage') and role not in ('owner','admin'));
create policy "rp delete" on public.role_permissions for delete to authenticated using (organization_id is not null and public.has_org_permission(organization_id,'settings','manage'));

-- create organization RPC (transactional)
create or replace function public.create_organization(_name text, _category text) returns uuid language plpgsql security definer set search_path = public as $$
declare _id uuid; _uid uuid := auth.uid();
begin
  if _uid is null then raise exception 'Not authenticated'; end if;
  insert into public.profiles (id) values (_uid) on conflict do nothing;
  insert into public.organizations (name, business_category, created_by) values (trim(_name), coalesce(_category,'event_management'), _uid) returning id into _id;
  insert into public.organization_members (organization_id, user_id, role) values (_id, _uid, 'owner');
  insert into public.organization_settings (organization_id) values (_id);
  insert into public.subscriptions (organization_id) values (_id);
  insert into public.branches (organization_id, name, is_head_office) values (_id, 'Head Office', true);
  return _id;
end $$;
revoke execute on function public.create_organization(text,text) from public, anon;
grant execute on function public.create_organization(text,text) to authenticated;

-- accept invitation RPC
create or replace function public.accept_invitation(_invitation uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare _inv public.invitations; _uid uuid := auth.uid();
begin
  select * into _inv from public.invitations where id = _invitation and status = 'pending' and lower(email) = lower(auth.jwt()->>'email');
  if not found then raise exception 'Invitation not found'; end if;
  insert into public.profiles (id) values (_uid) on conflict do nothing;
  insert into public.organization_members (organization_id, user_id, role) values (_inv.organization_id, _uid, _inv.role) on conflict (organization_id,user_id) do nothing;
  update public.invitations set status = 'accepted' where id = _invitation;
  return _inv.organization_id;
end $$;
revoke execute on function public.accept_invitation(uuid) from public, anon;
grant execute on function public.accept_invitation(uuid) to authenticated;

-- ========== ACTIVITY LOG ==========
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  summary text not null,
  created_at timestamptz not null default now()
);
create index on public.activity_logs(organization_id, created_at desc);
grant select, insert on public.activity_logs to authenticated;
grant all on public.activity_logs to service_role;
alter table public.activity_logs enable row level security;
create policy "log read" on public.activity_logs for select to authenticated using (public.is_org_member(organization_id));
create policy "log insert" on public.activity_logs for insert to authenticated with check (public.is_org_member(organization_id) and actor_id = auth.uid());

-- ========== CLIENTS ==========
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_number int not null,
  client_type text not null default 'individual' check (client_type in ('individual','company')),
  full_name text not null,
  company_name text,
  phone text, whatsapp text, email text,
  billing_address text, gstin text, pan text,
  category text,
  tags text[] not null default '{}',
  is_vip boolean not null default false,
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, client_number)
);
create index on public.clients(organization_id);

-- ========== LEADS ==========
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lead_number int not null,
  contact_name text not null,
  company_name text,
  phone text, whatsapp text, email text,
  event_category text,
  event_title text,
  event_date date,
  event_location text,
  guest_count int check (guest_count >= 0),
  budget_min numeric(14,2), budget_max numeric(14,2),
  source text not null default 'manual',
  assigned_to uuid references public.profiles(id) on delete set null,
  priority lead_priority not null default 'medium',
  stage lead_stage not null default 'new',
  requirements text,
  lost_reason text,
  next_follow_up_at timestamptz,
  client_id uuid references public.clients(id) on delete set null,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, lead_number)
);
create index on public.leads(organization_id, stage);

create table public.lead_activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','call','meeting','email','whatsapp','stage_change','follow_up')),
  body text not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index on public.lead_activities(lead_id, created_at desc);

-- ========== EVENTS ==========
create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_number int not null,
  name text not null,
  client_id uuid references public.clients(id) on delete set null,
  lead_id uuid references public.leads(id) on delete set null,
  category text,
  branch_id uuid references public.branches(id) on delete set null,
  manager_id uuid references public.profiles(id) on delete set null,
  start_date date not null,
  end_date date not null,
  venue text, location text,
  guest_count int,
  status event_status not null default 'planning',
  estimated_revenue numeric(14,2) not null default 0,
  budget numeric(14,2) not null default 0,
  estimated_expenses numeric(14,2) not null default 0,
  actual_expenses numeric(14,2) not null default 0,
  description text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, event_number),
  check (end_date >= start_date)
);
create index on public.events(organization_id, start_date);

-- ========== TASKS ==========
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text,
  status task_status not null default 'todo',
  priority lead_priority not null default 'medium',
  due_date date,
  assigned_to uuid references public.profiles(id) on delete set null,
  event_id uuid references public.events(id) on delete cascade,
  lead_id uuid references public.leads(id) on delete cascade,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tasks(organization_id, status);

-- numbering trigger
create or replace function public.assign_number() returns trigger language plpgsql security definer set search_path = public as $$
declare col text := tg_argv[0]; nxt int;
begin
  perform pg_advisory_xact_lock(hashtext(tg_table_name || new.organization_id::text));
  execute format('select coalesce(max(%I),0)+1 from public.%I where organization_id = $1', col, tg_table_name) into nxt using new.organization_id;
  new := jsonb_populate_record(new, jsonb_build_object(col, nxt));
  return new;
end $$;
create trigger clients_no before insert on public.clients for each row execute function public.assign_number('client_number');
create trigger leads_no before insert on public.leads for each row execute function public.assign_number('lead_number');
create trigger events_no before insert on public.events for each row execute function public.assign_number('event_number');

create trigger t1 before update on public.clients for each row execute function public.touch_updated_at();
create trigger t2 before update on public.leads for each row execute function public.touch_updated_at();
create trigger t3 before update on public.events for each row execute function public.touch_updated_at();
create trigger t4 before update on public.tasks for each row execute function public.touch_updated_at();
create trigger t5 before update on public.organizations for each row execute function public.touch_updated_at();

-- lead stage change logging
create or replace function public.log_lead_stage() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.stage is distinct from old.stage then
    insert into public.lead_activities (organization_id, lead_id, kind, body, actor_id)
    values (new.organization_id, new.id, 'stage_change', 'Stage changed from ' || old.stage || ' to ' || new.stage, auth.uid());
  end if;
  return new;
end $$;
create trigger lead_stage_log after update on public.leads for each row execute function public.log_lead_stage();

-- grants + RLS for business tables
grant select, insert, update, delete on public.clients, public.leads, public.lead_activities, public.events, public.tasks to authenticated;
grant all on public.clients, public.leads, public.lead_activities, public.events, public.tasks to service_role;
alter table public.clients enable row level security;
alter table public.leads enable row level security;
alter table public.lead_activities enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;

create policy "clients view" on public.clients for select to authenticated using (public.has_org_permission(organization_id,'clients','view'));
create policy "clients create" on public.clients for insert to authenticated with check (public.has_org_permission(organization_id,'clients','create'));
create policy "clients edit" on public.clients for update to authenticated using (public.has_org_permission(organization_id,'clients','edit'));
create policy "clients delete" on public.clients for delete to authenticated using (public.has_org_permission(organization_id,'clients','delete'));

create policy "leads view" on public.leads for select to authenticated using (public.has_org_permission(organization_id,'leads','view'));
create policy "leads create" on public.leads for insert to authenticated with check (public.has_org_permission(organization_id,'leads','create'));
create policy "leads edit" on public.leads for update to authenticated using (public.has_org_permission(organization_id,'leads','edit'));
create policy "leads delete" on public.leads for delete to authenticated using (public.has_org_permission(organization_id,'leads','delete'));

create policy "la view" on public.lead_activities for select to authenticated using (public.has_org_permission(organization_id,'leads','view'));
create policy "la create" on public.lead_activities for insert to authenticated with check (public.has_org_permission(organization_id,'leads','edit') and actor_id = auth.uid());

create policy "events view" on public.events for select to authenticated using (public.has_org_permission(organization_id,'events','view'));
create policy "events create" on public.events for insert to authenticated with check (public.has_org_permission(organization_id,'events','create'));
create policy "events edit" on public.events for update to authenticated using (public.has_org_permission(organization_id,'events','edit'));
create policy "events delete" on public.events for delete to authenticated using (public.has_org_permission(organization_id,'events','delete'));

create policy "tasks view" on public.tasks for select to authenticated using (public.has_org_permission(organization_id,'tasks','view') and (public.org_role_of(organization_id) <> 'staff' or assigned_to = auth.uid()));
create policy "tasks create" on public.tasks for insert to authenticated with check (public.has_org_permission(organization_id,'tasks','create'));
create policy "tasks edit" on public.tasks for update to authenticated using (public.has_org_permission(organization_id,'tasks','edit') and (public.org_role_of(organization_id) <> 'staff' or assigned_to = auth.uid()));
create policy "tasks delete" on public.tasks for delete to authenticated using (public.has_org_permission(organization_id,'tasks','delete'));

-- convert lead -> client + event (transactional)
create or replace function public.convert_lead(_lead uuid, _client uuid, _create_event boolean) returns uuid language plpgsql security invoker set search_path = public as $$
declare l public.leads; cid uuid := _client;
begin
  select * into l from public.leads where id = _lead;
  if not found then raise exception 'Lead not found'; end if;
  if cid is null then
    insert into public.clients (organization_id, full_name, company_name, phone, whatsapp, email, client_type, created_by)
    values (l.organization_id, l.contact_name, l.company_name, l.phone, l.whatsapp, l.email, case when l.company_name is null then 'individual' else 'company' end, auth.uid())
    returning id into cid;
  end if;
  update public.leads set client_id = cid, stage = 'won' where id = _lead;
  if _create_event and l.event_date is not null then
    insert into public.events (organization_id, name, client_id, lead_id, category, start_date, end_date, location, guest_count, estimated_revenue, status, created_by)
    values (l.organization_id, coalesce(l.event_title, l.contact_name || ' event'), cid, l.id, l.event_category, l.event_date, l.event_date, l.event_location, l.guest_count, coalesce(l.budget_max, 0), 'confirmed', auth.uid());
  end if;
  return cid;
end $$;
grant execute on function public.convert_lead(uuid,uuid,boolean) to authenticated;
