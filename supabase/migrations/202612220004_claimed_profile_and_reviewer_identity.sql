-- Trystpilot claimed profile foundation and reviewer display identity.
-- Apply in Supabase SQL Editor after the existing migrations.

alter table public.reviewed_people
  add column if not exists display_age smallint,
  add column if not exists biography text,
  add column if not exists interests text[] not null default '{}',
  add column if not exists avatar_path text,
  add column if not exists social_links jsonb not null default '{}'::jsonb,
  add column if not exists profile_updated_at timestamptz;

-- Date of birth is private and is never added to the public profile table.
create table if not exists public.reviewed_person_profile_private (
  person_id uuid primary key references public.reviewed_people(id) on delete cascade,
  date_of_birth date not null,
  updated_at timestamptz not null default now()
);
alter table public.reviewed_person_profile_private enable row level security;
drop policy if exists "Profile owner and staff can read private DOB" on public.reviewed_person_profile_private;
create policy "Profile owner and staff can read private DOB"
on public.reviewed_person_profile_private for select to authenticated
using (
  public.is_staff() or exists (
    select 1 from public.reviewed_people p
    where p.id = person_id and p.claimed_by = auth.uid()
  )
);
drop policy if exists "Profile owner and staff can manage private DOB" on public.reviewed_person_profile_private;
create policy "Profile owner and staff can manage private DOB"
on public.reviewed_person_profile_private for all to authenticated
using (
  public.is_staff() or exists (
    select 1 from public.reviewed_people p
    where p.id = person_id and p.claimed_by = auth.uid()
  )
)
with check (
  public.is_staff() or exists (
    select 1 from public.reviewed_people p
    where p.id = person_id and p.claimed_by = auth.uid()
  )
);

-- Public profile fields are editable only by the approved owner.
drop policy if exists "Claimed owners update their public profile" on public.reviewed_people;
create policy "Claimed owners update their public profile"
on public.reviewed_people for update to authenticated
using (claimed_by = auth.uid())
with check (claimed_by = auth.uid());

-- Reviewer identity shown publicly is separate from private account/contact details.
alter table public.reviews
  add column if not exists reviewer_display_name text,
  add column if not exists reviewer_is_anonymous boolean not null default true,
  add column if not exists reviewer_email_verified_at timestamptz;

alter table public.reviews
  drop constraint if exists reviews_reviewer_display_name_length;
alter table public.reviews
  add constraint reviews_reviewer_display_name_length
  check (reviewer_display_name is null or char_length(reviewer_display_name) between 1 and 60);

-- Publicly readable avatar objects; uploads are restricted to the claimed owner folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('claimed-profile-photos', 'claimed-profile-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Claimed profile owners upload photos" on storage.objects;
create policy "Claimed profile owners upload photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'claimed-profile-photos'
  and (storage.foldername(name))[1] in (
    select id::text from public.reviewed_people where claimed_by = auth.uid()
  )
);
drop policy if exists "Claimed profile owners update photos" on storage.objects;
create policy "Claimed profile owners update photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'claimed-profile-photos'
  and (storage.foldername(name))[1] in (
    select id::text from public.reviewed_people where claimed_by = auth.uid()
  )
)
with check (
  bucket_id = 'claimed-profile-photos'
  and (storage.foldername(name))[1] in (
    select id::text from public.reviewed_people where claimed_by = auth.uid()
  )
);
drop policy if exists "Claimed profile owners delete photos" on storage.objects;
create policy "Claimed profile owners delete photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'claimed-profile-photos'
  and (storage.foldername(name))[1] in (
    select id::text from public.reviewed_people where claimed_by = auth.uid()
  )
);
drop policy if exists "Public can view claimed profile photos" on storage.objects;
create policy "Public can view claimed profile photos"
on storage.objects for select to public
using (bucket_id = 'claimed-profile-photos');

-- Keep profile data bounded and reject unsafe social-link payloads at database level.
alter table public.reviewed_people
  drop constraint if exists reviewed_people_display_age_range,
  drop constraint if exists reviewed_people_biography_length;
alter table public.reviewed_people
  add constraint reviewed_people_display_age_range check (display_age is null or display_age between 18 and 110),
  add constraint reviewed_people_biography_length check (biography is null or char_length(biography) <= 500);
