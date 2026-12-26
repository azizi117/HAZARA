-- HAZARA JAT: video upload compatibility fix
-- Run this whole script once in Supabase SQL Editor.
-- This changes Storage settings and upload permission only. It does not delete user data.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hazara-media',
  'hazara-media',
  true,
  104857600,
  array[
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/x-m4v','video/quicktime','video/webm',
    'video/ogg','video/3gpp','video/3gpp2','video/x-matroska',
    'video/x-msvideo','video/mpeg'
  ]
)
on conflict (id) do update
set public = true,
    file_size_limit = 104857600,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "hazara media authenticated upload fix" on storage.objects;
create policy "hazara media authenticated upload fix"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'hazara-media'
  and (storage.foldername(name))[1] = auth.uid()::text
);

grant insert on storage.objects to authenticated;
grant select on storage.objects to anon, authenticated;

commit;
