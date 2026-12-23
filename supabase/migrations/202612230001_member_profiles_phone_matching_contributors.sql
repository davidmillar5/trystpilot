-- Member profiles, private phone matching and contributor reputation.
-- Apply after 202612220007_claimed_profile_gallery.sql.

alter table public.reviews add column if not exists reviewer_profile_slug text;

create or replace function public.normalise_mobile(p_mobile text)
returns text language sql immutable
as $$
  select case
    when regexp_replace(coalesce(p_mobile,''), '\D', '', 'g') like '0044%'
      then '44' || substr(regexp_replace(p_mobile, '\D', '', 'g'), 5)
    when regexp_replace(coalesce(p_mobile,''), '\D', '', 'g') like '0%'
      then '44' || substr(regexp_replace(p_mobile, '\D', '', 'g'), 2)
    else regexp_replace(coalesce(p_mobile,''), '\D', '', 'g')
  end;
$$;

alter table public.reviewed_people
  add column if not exists member_match_id uuid references auth.users(id) on delete set null;
create index if not exists reviewed_people_member_match_idx on public.reviewed_people(member_match_id) where member_match_id is not null;

alter table public.member_profiles
  add column if not exists public_slug text,
  add column if not exists biography text not null default '',
  add column if not exists profile_completed_at timestamptz;

create unique index if not exists member_profiles_public_slug_uidx
  on public.member_profiles(public_slug) where public_slug is not null;

create table if not exists public.member_profile_private (
  user_id uuid primary key references auth.users(id) on delete cascade,
  mobile_number text not null,
  mobile_normalised text generated always as (public.normalise_mobile(mobile_number)) stored,
  mobile_confirmed_by_member boolean not null default false,
  updated_at timestamptz not null default now(),
  constraint member_mobile_length check (char_length(mobile_normalised) between 10 and 15)
);
create unique index if not exists member_profile_private_mobile_uidx
  on public.member_profile_private(mobile_normalised);

alter table public.member_profile_private enable row level security;
drop policy if exists "Members read own private contact" on public.member_profile_private;
create policy "Members read own private contact"
  on public.member_profile_private for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

create or replace function public.save_member_profile(
  p_display_name text, p_mobile_number text, p_biography text default ''
) returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare v_user uuid := auth.uid(); v_slug text; v_mobile text;
begin
  if v_user is null then raise exception 'Please sign in to create your profile.'; end if;
  if p_display_name is null or char_length(trim(p_display_name)) not between 1 and 60 then
    raise exception 'Your display name must be 1–60 characters.';
  end if;
  v_mobile := public.normalise_mobile(p_mobile_number);
  if char_length(v_mobile) not between 10 and 15 then raise exception 'Enter a valid mobile number, including the country code if outside the UK.'; end if;
  if p_biography is not null and char_length(p_biography) > 500 then raise exception 'Your bio must be 500 characters or fewer.'; end if;

  v_slug := lower(regexp_replace(trim(p_display_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(v_user::text, 1, 8);
  update public.member_profiles
    set display_name = trim(p_display_name), public_slug = v_slug,
        biography = coalesce(trim(p_biography), ''), profile_completed_at = now()
    where id = v_user;
  if not found then
    insert into public.member_profiles(id, display_name, public_slug, biography, profile_completed_at)
    values(v_user, trim(p_display_name), v_slug, coalesce(trim(p_biography), ''), now());
  end if;
  insert into public.member_profile_private(user_id, mobile_number, mobile_confirmed_by_member)
  values(v_user, trim(p_mobile_number), true)
  on conflict(user_id) do update set mobile_number = excluded.mobile_number,
    mobile_confirmed_by_member = true, updated_at = now();
  update public.reviews set reviewer_profile_slug = v_slug where author_id = v_user;

  -- A matching number links eligible existing reviewed-person records to this member.
  -- This is a self-declaration, not proof of number ownership; no SMS is sent.
  update public.reviewed_people rp
    set member_match_id = v_user
    where rp.member_match_id is null
      and exists (
        select 1 from public.reviewed_person_private rpp
        where rpp.person_id = rp.id
          and public.normalise_mobile(rpp.mobile_number) = v_mobile
      );
  return v_slug;
end;
$$;
revoke all on function public.save_member_profile(text,text,text) from public;
grant execute on function public.save_member_profile(text,text,text) to authenticated;

-- Public member profile and contribution summary. Contact numbers are never returned.
create or replace function public.get_member_public_profile(p_slug text)
returns table (
  user_id uuid, display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text
)
language sql stable security definer set search_path = public
as $$
  select mp.id, mp.display_name, mp.biography, mp.avatar_path,
    count(r.id) filter (where r.status = 'approved') as contribution_count,
    case
      when count(r.id) filter (where r.status = 'approved') >= 25 then 'Community Champion'
      when count(r.id) filter (where r.status = 'approved') >= 10 then 'Trusted Contributor'
      when count(r.id) filter (where r.status = 'approved') >= 3 then 'Helpful Contributor'
      else null
    end
  from public.member_profiles mp
  left join public.reviews r on r.author_id = mp.id
  where mp.public_slug = p_slug and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path;
$$;
grant execute on function public.get_member_public_profile(text) to anon, authenticated;

-- Approved reviews written by members with a completed public profile are visible
-- on that reviewer's contribution page, not included in anyone's received rating.
drop policy if exists "Public can view approved member contributions" on public.reviews;
create policy "Public can view approved member contributions"
  on public.reviews for select to anon, authenticated
  using (
    status = 'approved'
    and exists (
      select 1 from public.member_profiles mp
      where mp.id = author_id and mp.profile_completed_at is not null
    )
  );

-- Remove earlier overloads so PostgREST resolves the required-mobile RPC unambiguously.
drop function if exists public.submit_experience(text,text,text,integer,text,text);
drop function if exists public.submit_experience(text,text,text,integer,text,text,text);
drop function if exists public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision);

-- Require the reviewer's account and the target person's mobile number.
create or replace function public.submit_experience(
  p_first_name text, p_town text, p_category text, p_rating integer,
  p_headline text, p_body text, p_gender text,
  p_latitude double precision, p_longitude double precision,
  p_target_mobile_number text
) returns uuid
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_person uuid;
  v_matched_member uuid;
  v_slug text;
  v_mobile text := public.normalise_mobile(p_target_mobile_number);
begin
  if v_user is null then raise exception 'Please sign in before submitting an experience.'; end if;
  if not exists (select 1 from public.member_profile_private where user_id = v_user) then
    raise exception 'Please complete your member profile, including your mobile number, before leaving a review.';
  end if;
  if char_length(v_mobile) not between 10 and 15 then raise exception 'Enter the mobile number of the person you are reviewing.'; end if;
  if exists (select 1 from public.member_profile_private where user_id = v_user and mobile_normalised = v_mobile) then
    raise exception 'You cannot review yourself.';
  end if;
  if p_first_name is null or char_length(trim(p_first_name)) not between 1 and 40 then raise exception 'Enter a first name (1–40 characters).'; end if;
  if p_town is null or char_length(trim(p_town)) not between 1 and 80 then raise exception 'Enter a town or city (1–80 characters).'; end if;
  if p_category not in ('Dating','Relationships','Casual & Hookups') then raise exception 'Choose a valid experience category.'; end if;
  if p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5.'; end if;
  if p_headline is null or char_length(trim(p_headline)) not between 5 and 120 then raise exception 'Your headline must be 5–120 characters.'; end if;
  if p_body is null or char_length(trim(p_body)) not between 20 and 3000 then raise exception 'Your experience must be 20–3,000 characters.'; end if;
  if p_gender not in ('Woman','Man','Non-binary','Prefer not to say') and p_gender is not null then raise exception 'Choose a valid gender option.'; end if;
  if (p_latitude is null) <> (p_longitude is null) then raise exception 'Location coordinates must be supplied together.'; end if;

  select mpp.user_id into v_matched_member
  from public.member_profile_private mpp
  where mpp.mobile_normalised = v_mobile
  limit 1;

  select rp.id into v_person
  from public.reviewed_people rp
  join public.reviewed_person_private rpp on rpp.person_id = rp.id
  where public.normalise_mobile(rpp.mobile_number) = v_mobile
  order by rp.created_at asc limit 1;

  if v_person is null then
    v_slug := lower(regexp_replace(trim(p_first_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
    insert into public.reviewed_people(public_first_name,town,public_slug,publication_status,gender,latitude,longitude,member_match_id)
    values(trim(p_first_name),trim(p_town),v_slug,'pending',p_gender,p_latitude,p_longitude,v_matched_member)
    returning id into v_person;
    insert into public.reviewed_person_private(person_id, full_name, mobile_number)
    values(v_person, trim(p_first_name), trim(p_target_mobile_number));
  end if;
  if v_matched_member is not null then
    update public.reviewed_people set member_match_id = v_matched_member where id = v_person and member_match_id is null;
  end if;

  insert into public.reviews(author_id,person_id,category,rating,headline,body,status,reviewer_display_name,reviewer_is_anonymous,reviewer_profile_slug)
  select v_user, v_person, p_category, p_rating, trim(p_headline), trim(p_body), 'pending', mp.display_name, false, mp.public_slug
  from public.member_profiles mp where mp.id = v_user;
  return v_person;
end;
$$;
revoke all on function public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text) from public;
grant execute on function public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text) to authenticated;
