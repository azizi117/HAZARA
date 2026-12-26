-- HAZARA: repair profile photo uploads (safe to run more than once)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hazara-media','hazara-media',true,52428800,
array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=true,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "public media read" on storage.objects;
create policy "public media read" on storage.objects for select using (bucket_id='hazara-media');

drop policy if exists "authenticated media upload" on storage.objects;
create policy "authenticated media upload" on storage.objects for insert to authenticated
with check (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "owner media update" on storage.objects;
create policy "owner media update" on storage.objects for update to authenticated
using (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text)
with check (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text);

drop policy if exists "owner media delete" on storage.objects;
create policy "owner media delete" on storage.objects for delete to authenticated
using (bucket_id='hazara-media' and (storage.foldername(name))[1]=auth.uid()::text);
