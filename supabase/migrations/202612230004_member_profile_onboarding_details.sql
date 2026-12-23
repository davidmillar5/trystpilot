-- Optional profile details and moderated gallery for unified member profiles.
alter table public.member_profiles
  add column if not exists interests text[] not null default '{}',
  add column if not exists social_links jsonb not null default '{}'::jsonb;

create table if not exists public.member_profile_gallery (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null unique,
  moderation_status text not null default 'pending'
    check (moderation_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index if not exists member_profile_gallery_user_idx
  on public.member_profile_gallery(user_id, created_at desc);
alter table public.member_profile_gallery enable row level security;

drop policy if exists "Public can view approved member gallery photos" on public.member_profile_gallery;
create policy "Public can view approved member gallery photos"
  on public.member_profile_gallery for select to anon, authenticated
  using (moderation_status = 'approved');

drop policy if exists "Members can view own gallery photos" on public.member_profile_gallery;
create policy "Members can view own gallery photos"
  on public.member_profile_gallery for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

drop policy if exists "Members can add pending gallery photos" on public.member_profile_gallery;
create policy "Members can add pending gallery photos"
  on public.member_profile_gallery for insert to authenticated
  with check (user_id = auth.uid() and moderation_status = 'pending');

drop policy if exists "Members can delete own gallery photos" on public.member_profile_gallery;
create policy "Members can delete own gallery photos"
  on public.member_profile_gallery for delete to authenticated
  using (user_id = auth.uid() or public.is_staff());

drop policy if exists "Staff can moderate member gallery photos" on public.member_profile_gallery;
create policy "Staff can moderate member gallery photos"
  on public.member_profile_gallery for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-profile-gallery','member-profile-gallery',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Members upload own profile gallery images" on storage.objects;
create policy "Members upload own profile gallery images" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'member-profile-gallery'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Members delete own profile gallery images" on storage.objects;
create policy "Members delete own profile gallery images" on storage.objects
  for delete to authenticated using (
    bucket_id = 'member-profile-gallery'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "Public can view member profile gallery images" on storage.objects;
create policy "Public can view member profile gallery images" on storage.objects
  for select to anon, authenticated using (bucket_id = 'member-profile-gallery');

create or replace function public.save_member_profile_details(
  p_interests text[] default '{}',
  p_social_links jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = public
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Please sign in to update your profile.'; end if;
  if coalesce(array_length(p_interests,1),0) > 20 then raise exception 'Please add no more than 20 interests.'; end if;
  if exists (select 1 from unnest(coalesce(p_interests,'{}'::text[])) as interests(value) where char_length(value) > 40) then
    raise exception 'Each interest must be 40 characters or fewer.';
  end if;
  if jsonb_typeof(coalesce(p_social_links,'{}'::jsonb)) <> 'object' then
    raise exception 'Social links must be supplied as a valid object.';
  end if;
  if exists (
    select 1 from jsonb_each_text(coalesce(p_social_links,'{}'::jsonb)) e
    where e.key not in ('Instagram','Facebook','TikTok','Snapchat','X','Website')
      or char_length(e.value) > 300
      or (e.value <> '' and e.value !~* '^https://')
  ) then raise exception 'Social links must be secure https:// URLs.'; end if;
  update public.member_profiles
    set interests = coalesce(p_interests,'{}'::text[]),
        social_links = coalesce(p_social_links,'{}'::jsonb)
    where id = v_user;
  if not found then raise exception 'Please save your basic profile first.'; end if;
  -- Keep the linked review identity's public details in sync with the one member profile.
  update public.reviewed_people rp
    set interests = coalesce(p_interests,'{}'::text[]),
        social_links = coalesce(p_social_links,'{}'::jsonb)
    where rp.member_match_id = v_user and rp.publication_status = 'approved';
end;
$$;
revoke all on function public.save_member_profile_details(text[],jsonb) from public;
grant execute on function public.save_member_profile_details(text[],jsonb) to authenticated;

drop function if exists public.get_member_public_profile(text);
create function public.get_member_public_profile(p_slug text)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text,
  interests text[], social_links jsonb
)
language sql stable security definer set search_path = public
as $$
  select mp.display_name, mp.biography, mp.avatar_path,
    count(r.id) filter (where r.status = 'approved') as contribution_count,
    case
      when count(r.id) filter (where r.status = 'approved') >= 25 then 'Community Champion'
      when count(r.id) filter (where r.status = 'approved') >= 10 then 'Trusted Contributor'
      when count(r.id) filter (where r.status = 'approved') >= 3 then 'Helpful Contributor'
      else null
    end,
    mp.interests, mp.social_links
  from public.member_profiles mp
  left join public.reviews r on r.author_id = mp.id
  where mp.public_slug = p_slug and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path, mp.interests, mp.social_links;
$$;

drop function if exists public.get_member_public_profile_for_person(uuid);
create function public.get_member_public_profile_for_person(p_person_id uuid)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text,
  interests text[], social_links jsonb
)
language sql stable security definer set search_path = public
as $$
  select mp.display_name, mp.biography, mp.avatar_path,
    count(r.id) filter (where r.status = 'approved') as contribution_count,
    case
      when count(r.id) filter (where r.status = 'approved') >= 25 then 'Community Champion'
      when count(r.id) filter (where r.status = 'approved') >= 10 then 'Trusted Contributor'
      when count(r.id) filter (where r.status = 'approved') >= 3 then 'Helpful Contributor'
      else null
    end,
    mp.interests, mp.social_links
  from public.reviewed_people rp
  join public.member_profiles mp on mp.id = rp.member_match_id
  left join public.reviews r on r.author_id = mp.id
  where rp.id = p_person_id and rp.publication_status = 'approved'
    and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path, mp.interests, mp.social_links;
$$;
grant execute on function public.get_member_public_profile(text) to anon, authenticated;
grant execute on function public.get_member_public_profile_for_person(uuid) to anon, authenticated;

create or replace function public.get_member_profile_gallery_by_slug(p_slug text)
returns table (id uuid, storage_path text, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select g.id, g.storage_path, g.created_at
  from public.member_profile_gallery g
  join public.member_profiles mp on mp.id = g.user_id
  where mp.public_slug = p_slug and mp.profile_completed_at is not null
    and g.moderation_status = 'approved'
  order by g.created_at desc;
$$;
create or replace function public.get_member_profile_gallery_for_person(p_person_id uuid)
returns table (id uuid, storage_path text, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select g.id, g.storage_path, g.created_at
  from public.member_profile_gallery g
  join public.reviewed_people rp on rp.member_match_id = g.user_id
  join public.member_profiles mp on mp.id = g.user_id
  where rp.id = p_person_id and rp.publication_status = 'approved'
    and mp.profile_completed_at is not null and g.moderation_status = 'approved'
  order by g.created_at desc;
$$;
grant execute on function public.get_member_profile_gallery_by_slug(text) to anon, authenticated;
grant execute on function public.get_member_profile_gallery_for_person(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
