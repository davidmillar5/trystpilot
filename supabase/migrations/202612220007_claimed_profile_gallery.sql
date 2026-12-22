-- Optional claimed-profile photo gallery. Gallery uploads remain private until approved by moderation.
create table if not exists public.reviewed_person_gallery (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.reviewed_people(id) on delete cascade,
  storage_path text not null unique,
  moderation_status text not null default 'pending' check (moderation_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.reviewed_person_gallery enable row level security;

drop policy if exists "Public can view approved profile gallery photos" on public.reviewed_person_gallery;
create policy "Public can view approved profile gallery photos"
on public.reviewed_person_gallery for select to anon, authenticated
using (moderation_status = 'approved');

drop policy if exists "Owners can view their profile gallery" on public.reviewed_person_gallery;
create policy "Owners can view their profile gallery"
on public.reviewed_person_gallery for select to authenticated
using (exists (
  select 1 from public.reviewed_people p
  where p.id = person_id and p.claimed_by = auth.uid()
));

drop policy if exists "Owners can add pending gallery photos" on public.reviewed_person_gallery;
create policy "Owners can add pending gallery photos"
on public.reviewed_person_gallery for insert to authenticated
with check (
  moderation_status = 'pending' and exists (
    select 1 from public.reviewed_people p
    where p.id = person_id and p.claimed_by = auth.uid() and p.claim_status = 'claimed'
  )
);

drop policy if exists "Owners can remove their gallery photos" on public.reviewed_person_gallery;
create policy "Owners can remove their gallery photos"
on public.reviewed_person_gallery for delete to authenticated
using (exists (
  select 1 from public.reviewed_people p
  where p.id = person_id and p.claimed_by = auth.uid()
));

drop policy if exists "Staff can moderate profile gallery photos" on public.reviewed_person_gallery;
create policy "Staff can moderate profile gallery photos"
on public.reviewed_person_gallery for update to authenticated
using (public.is_staff()) with check (public.is_staff());

drop policy if exists "Staff can view all profile gallery photos" on public.reviewed_person_gallery;
create policy "Staff can view all profile gallery photos"
on public.reviewed_person_gallery for select to authenticated
using (public.is_staff());

-- Reuse the existing claimed-profile photo bucket and owner-folder restrictions.
