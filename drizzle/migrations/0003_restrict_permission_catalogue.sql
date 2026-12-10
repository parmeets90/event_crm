drop policy "perm catalogue" on public.permissions;
create policy "perm catalogue members" on public.permissions for select to authenticated
  using (exists (select 1 from public.organization_members m where m.user_id = auth.uid() and m.status = 'active'));