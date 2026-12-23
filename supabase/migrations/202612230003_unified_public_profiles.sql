-- Unify a member account and its matched review profile under one public URL.
-- The existing reviewed_people profile is canonical whenever a matching approved
-- profile exists. Otherwise the member's own slug remains usable at /profile/[slug].

create or replace function public.get_member_public_profile_by_user(p_user_id uuid)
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
  where mp.id = p_user_id and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path;
$$;
revoke all on function public.get_member_public_profile_by_user(uuid) from public;
grant execute on function public.get_member_public_profile_by_user(uuid) to anon, authenticated;

create or replace function public.save_member_profile(
  p_display_name text, p_mobile_number text, p_biography text default ''
) returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_member_slug text;
  v_public_slug text;
  v_mobile text;
  v_person_id uuid;
begin
  if v_user is null then raise exception 'Please sign in to create your profile.'; end if;
  if p_display_name is null or char_length(trim(p_display_name)) not between 1 and 60 then
    raise exception 'Your display name must be 1–60 characters.';
  end if;
  v_mobile := public.normalise_mobile(p_mobile_number);
  if char_length(v_mobile) not between 10 and 15 then
    raise exception 'Enter a valid mobile number, including the country code if outside the UK.';
  end if;
  if p_biography is not null and char_length(p_biography) > 500 then
    raise exception 'Your bio must be 500 characters or fewer.';
  end if;

  v_member_slug := lower(regexp_replace(trim(p_display_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(v_user::text, 1, 8);

  update public.member_profiles
    set display_name = trim(p_display_name), public_slug = v_member_slug,
        biography = coalesce(trim(p_biography), ''), profile_completed_at = now()
    where id = v_user;
  if not found then
    insert into public.member_profiles(id, display_name, public_slug, biography, profile_completed_at)
    values(v_user, trim(p_display_name), v_member_slug, coalesce(trim(p_biography), ''), now());
  end if;

  insert into public.member_profile_private(user_id, mobile_number, mobile_confirmed_by_member)
  values(v_user, trim(p_mobile_number), true)
  on conflict(user_id) do update set mobile_number = excluded.mobile_number,
    mobile_confirmed_by_member = true, updated_at = now();

  -- Choose one approved review profile as the public identity for this member.
  select rp.id, rp.public_slug
    into v_person_id, v_public_slug
  from public.reviewed_people rp
  join public.reviewed_person_private rpp on rpp.person_id = rp.id
  where public.normalise_mobile(rpp.mobile_number) = v_mobile
    and rp.publication_status = 'approved'
    and (rp.member_match_id is null or rp.member_match_id = v_user)
  order by rp.created_at asc
  limit 1;

  if v_person_id is not null then
    update public.reviewed_people
      set member_match_id = v_user,
          biography = coalesce(trim(p_biography), '')
      where id = v_person_id;
    -- A member can be linked to only one canonical approved review profile.
    update public.reviewed_people
      set member_match_id = null
      where member_match_id = v_user and id <> v_person_id;
  else
    v_public_slug := v_member_slug;
    update public.reviewed_people
      set member_match_id = null
      where member_match_id = v_user;
  end if;

  update public.reviews
    set reviewer_profile_slug = v_public_slug
    where author_id = v_user;

  return v_public_slug;
end;
$$;
revoke all on function public.save_member_profile(text,text,text) from public;
grant execute on function public.save_member_profile(text,text,text) to authenticated;

-- Resolve the member data through safe public RPCs so the auth user UUID is
-- never selected by the public profile page.
create or replace function public.get_member_public_profile_for_person(p_person_id uuid)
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
