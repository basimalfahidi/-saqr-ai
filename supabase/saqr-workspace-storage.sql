-- SAQR AI: private persistent workspace storage.
-- Run once in Supabase SQL Editor. The bucket is private; users can access only their own UUID folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('saqr-workspaces', 'saqr-workspaces', false, 20971520,
  array['application/octet-stream','text/plain','text/markdown','text/csv','application/json','text/html','text/css','text/javascript','application/pdf','image/png','image/jpeg','image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "SAQR users read own workspace files" on storage.objects;
create policy "SAQR users read own workspace files" on storage.objects
for select to authenticated
using (bucket_id = 'saqr-workspaces' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "SAQR users upload own workspace files" on storage.objects;
create policy "SAQR users upload own workspace files" on storage.objects
for insert to authenticated
with check (bucket_id = 'saqr-workspaces' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "SAQR users delete own workspace files" on storage.objects;
create policy "SAQR users delete own workspace files" on storage.objects
for delete to authenticated
using (bucket_id = 'saqr-workspaces' and (storage.foldername(name))[1] = (select auth.uid())::text);
