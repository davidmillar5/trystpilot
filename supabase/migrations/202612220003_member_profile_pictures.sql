-- Optional member profile pictures for Trystpilot.
-- Run this migration in the Supabase SQL Editor.

alter table public.member_profiles
  add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'member-avatars',
  'member-avatars',
  true,
  5242880,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Members can upload their own avatar" on storage.objects;
create policy "Members can upload their own avatar"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'member-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Members can update their own avatar" on storage.objects;
create policy "Members can update their own avatar"
on storage.objects for update to authenticated
using (
  bucket_id = 'member-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'member-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Members can delete their own avatar" on storage.objects;
create policy "Members can delete their own avatar"
on storage.objects for delete to authenticated
using (
  bucket_id = 'member-avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Public can view member avatars" on storage.objects;
create policy "Public can view member avatars"
on storage.objects for select to anon, authenticated
using (bucket_id = 'member-avatars');
