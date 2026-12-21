-- Trystpilot initial schema
-- Run this whole file in Supabase SQL Editor before enabling real submissions.
-- Private reviewed-person identity details are deliberately separated from public profile data.

create extension if not exists pgcrypto;

create table if not exists public.member_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

create table if not exists public.reviewed_people (
  id uuid primary key default gen_random_uuid(),
  public_first_name text not null check (char_length(public_first_name) between 1 and 40),
  town text not null check (char_length(town) between 1 and 80),
  public_slug text unique not null,
  claimed_by uuid references auth.users(id) on delete set null,
  claim_status text not null default 'unclaimed' check (claim_status in ('unclaimed','pending','claimed')),
  created_at timestamptz not null default now()
);

-- This table must never be readable by ordinary members or the public.
create table if not exists public.reviewed_person_private (
  person_id uuid primary key references public.reviewed_people(id) on delete cascade,
  full_name text not null,
  mobile_number text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete restrict,
  person_id uuid not null references public.reviewed_people(id) on delete restrict,
  category text not null check (category in ('Dating','Relationships','Casual & Hookups')),
  rating smallint not null check (rating between 1 and 5),
  headline text not null check (char_length(headline) between 5 and 120),
  body text not null check (char_length(body) between 20 and 3000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','removed')),
  moderation_note text,
  created_at timestamptz not null default now(),
  moderated_at timestamptz,
  moderated_by uuid references auth.users(id)
);

create table if not exists public.profile_claims (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.reviewed_people(id) on delete cascade,
  claimant_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  mobile_verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(person_id, claimant_id)
);

create table if not exists public.review_responses (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users(id) on delete set null,
  review_id uuid references public.reviews(id) on delete cascade,
  person_id uuid references public.reviewed_people(id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','investigating','resolved','dismissed')),
  created_at timestamptz not null default now(),
  check (review_id is not null or person_id is not null)
);

create table if not exists public.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin','moderator')),
  created_at timestamptz not null default now()
);

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_roles
    where user_id = auth.uid()
  );
$$;

alter table public.member_profiles enable row level security;
alter table public.reviewed_people enable row level security;
alter table public.reviewed_person_private enable row level security;
alter table public.reviews enable row level security;
alter table public.profile_claims enable row level security;
alter table public.review_responses enable row level security;
alter table public.reports enable row level security;
alter table public.admin_roles enable row level security;

create policy "Members can read their own member profile"
on public.member_profiles for select to authenticated
using (id = auth.uid() or public.is_staff());
create policy "Members can create their own member profile"
on public.member_profiles for insert to authenticated
with check (id = auth.uid());
create policy "Members can update their own member profile"
on public.member_profiles for update to authenticated
using (id = auth.uid() or public.is_staff())
with check (id = auth.uid() or public.is_staff());

create policy "Public can view reviewed-person public profiles"
on public.reviewed_people for select to anon, authenticated
using (true);
create policy "Staff can manage reviewed-person profiles"
on public.reviewed_people for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "Only staff can access private identity details"
on public.reviewed_person_private for all to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "Public can read approved reviews"
on public.reviews for select to anon, authenticated
using (status = 'approved' or author_id = auth.uid() or public.is_staff());
create policy "Members can submit their own pending reviews"
on public.reviews for insert to authenticated
with check (author_id = auth.uid() and status = 'pending');
create policy "Staff can update reviews"
on public.reviews for update to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "Members can view their own claims"
on public.profile_claims for select to authenticated
using (claimant_id = auth.uid() or public.is_staff());
create policy "Members can request a claim"
on public.profile_claims for insert to authenticated
with check (claimant_id = auth.uid() and status = 'pending');
create policy "Staff can manage claims"
on public.profile_claims for update to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "Public can read approved responses"
on public.review_responses for select to anon, authenticated
using (status = 'approved' or author_id = auth.uid() or public.is_staff());
create policy "Members can submit responses pending moderation"
on public.review_responses for insert to authenticated
with check (author_id = auth.uid() and status = 'pending');
create policy "Staff can moderate responses"
on public.review_responses for update to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "Reporters and staff can view reports"
on public.reports for select to authenticated
using (reporter_id = auth.uid() or public.is_staff());
create policy "Authenticated members can submit reports"
on public.reports for insert to authenticated
with check (reporter_id = auth.uid() or reporter_id is null);
create policy "Staff can manage reports"
on public.reports for update to authenticated
using (public.is_staff()) with check (public.is_staff());

create policy "Only staff can view admin roles"
on public.admin_roles for select to authenticated
using (user_id = auth.uid() or public.is_staff());

-- Create a member profile automatically after Supabase Auth registration.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.member_profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', 'Member'));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- No member-facing policy permits creating or changing admin_roles.
-- Assign the first admin manually in SQL only after the owner's account exists.
