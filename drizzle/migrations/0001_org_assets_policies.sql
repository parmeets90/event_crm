
create policy "org assets read" on storage.objects for select to authenticated
  using (bucket_id = 'org-assets' and public.is_org_member(((storage.foldername(name))[1])::uuid));
create policy "org assets insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'org-assets' and public.has_org_permission(((storage.foldername(name))[1])::uuid, 'settings', 'manage'));
create policy "org assets update" on storage.objects for update to authenticated
  using (bucket_id = 'org-assets' and public.has_org_permission(((storage.foldername(name))[1])::uuid, 'settings', 'manage'));
create policy "org assets delete" on storage.objects for delete to authenticated
  using (bucket_id = 'org-assets' and public.has_org_permission(((storage.foldername(name))[1])::uuid, 'settings', 'manage'));
