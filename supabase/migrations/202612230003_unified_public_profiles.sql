-- Unify a member account and its matched review profile under one public URL.
-- The existing reviewed_people profile is canonical whenever a matching approved
-- profile exists. Otherwise the member's own slug remains usable at /profile/[slug].

-- Resolve the member data through safe public RPCs so the auth user UUID is
-- never selected by the public profile page.
create or replace function public.get_member_public_profile_for_person(p_person_id uuid)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text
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
    end
  from public.reviewed_people rp
  join public.member_profiles mp on mp.id = rp.member_match_id
  left join public.reviews r on r.author_id = mp.id
  where rp.id = p_person_id and rp.publication_status = 'approved'
    and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path;
$$;

create or replace function public.get_member_canonical_profile_slug(p_member_slug text)
returns text
language sql stable security definer set search_path = public
as $$
  select rp.public_slug
  from public.member_profiles mp
  join public.reviewed_people rp on rp.member_match_id = mp.id
  where mp.public_slug = p_member_slug and mp.profile_completed_at is not null
    and rp.publication_status = 'approved'
  order by rp.created_at asc
  limit 1;
$$;

revoke all on function public.get_member_public_profile_for_person(uuid) from public;
revoke all on function public.get_member_canonical_profile_slug(text) from public;
grant execute on function public.get_member_public_profile_for_person(uuid) to anon, authenticated;
grant execute on function public.get_member_canonical_profile_slug(text) to anon, authenticated;

-- Return only approved contribution content, never the author's auth user ID.
create or replace function public.get_member_contributions_for_person(p_person_id uuid)
returns table (
  id uuid, category text, rating integer, headline text, body text, created_at timestamptz,
  reviewed_person_first_name text, reviewed_person_town text, reviewed_person_slug text
)
language sql stable security definer set search_path = public
as $$
  select r.id, r.category, r.rating, r.headline, r.body, r.created_at,
    target.public_first_name, target.town, target.public_slug
  from public.reviewed_people source
  join public.member_profiles mp on mp.id = source.member_match_id
  join public.reviews r on r.author_id = mp.id and r.status = 'approved'
  left join public.reviewed_people target on target.id = r.person_id and target.publication_status = 'approved'
  where source.id = p_person_id and source.publication_status = 'approved'
    and mp.profile_completed_at is not null
  order by r.created_at desc;
$$;

create or replace function public.get_member_contributions_by_slug(p_member_slug text)
returns table (
  id uuid, category text, rating integer, headline text, body text, created_at timestamptz,
  reviewed_person_first_name text, reviewed_person_town text, reviewed_person_slug text
)
language sql stable security definer set search_path = public
as $$
  select r.id, r.category, r.rating, r.headline, r.body, r.created_at,
    target.public_first_name, target.town, target.public_slug
  from public.member_profiles mp
  join public.reviews r on r.author_id = mp.id and r.status = 'approved'
  left join public.reviewed_people target on target.id = r.person_id and target.publication_status = 'approved'
  where mp.public_slug = p_member_slug and mp.profile_completed_at is not null
  order by r.created_at desc;
$$;

revoke all on function public.get_member_contributions_for_person(uuid) from public;
revoke all on function public.get_member_contributions_by_slug(text) from public;
grant execute on function public.get_member_contributions_for_person(uuid) to anon, authenticated;
grant execute on function public.get_member_contributions_by_slug(text) to anon, authenticated;

-- Replace the original member-profile RPC so its public response no longer
-- contains the authentication user UUID.
drop function if exists public.get_member_public_profile(text);
create function public.get_member_public_profile(p_slug text)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text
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
    end
  from public.member_profiles mp
  left join public.reviews r on r.author_id = mp.id
  where mp.public_slug = p_slug and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path;
$$;
revoke all on function public.get_member_public_profile(text) from public;
grant execute on function public.get_member_public_profile(text) to anon, authenticated;

notify pgrst, 'reload schema';
