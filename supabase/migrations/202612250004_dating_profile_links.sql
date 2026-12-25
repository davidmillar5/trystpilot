-- Store dating-app profile links separately from social links.
alter table public.member_profiles
  add column if not exists dating_links jsonb not null default '{}'::jsonb;

-- Three-argument version used by the updated member profile editor.
create or replace function public.save_member_profile_details(
  p_interests text[] default '{}',
  p_social_links jsonb default '{}'::jsonb,
  p_dating_links jsonb default '{}'::jsonb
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
  if jsonb_typeof(coalesce(p_social_links,'{}'::jsonb)) <> 'object'
    or jsonb_typeof(coalesce(p_dating_links,'{}'::jsonb)) <> 'object' then
    raise exception 'Profile links must be supplied as valid objects.';
  end if;
  if exists (
    select 1 from jsonb_each_text(coalesce(p_social_links,'{}'::jsonb)) e
    where e.key not in ('Instagram','Facebook','TikTok','Snapchat','X','Website')
      or char_length(e.value) > 300
      or (e.value <> '' and e.value !~* '^https://')
  ) then raise exception 'Social links must be secure https:// URLs.'; end if;
  if exists (
    select 1 from jsonb_each_text(coalesce(p_dating_links,'{}'::jsonb)) e
    where e.key not in ('Tinder','Bumble','Hinge','Grindr','HER','Feeld','Other')
      or char_length(e.value) > 500
      or (e.value <> '' and e.value !~* '^https://')
  ) then raise exception 'Dating profile links must be secure https:// URLs.'; end if;
  update public.member_profiles
    set interests = coalesce(p_interests,'{}'::text[]),
        social_links = coalesce(p_social_links,'{}'::jsonb),
        dating_links = coalesce(p_dating_links,'{}'::jsonb)
    where id = v_user;
  if not found then raise exception 'Please save your basic profile first.'; end if;
  update public.reviewed_people rp
    set interests = coalesce(p_interests,'{}'::text[]),
        social_links = coalesce(p_social_links,'{}'::jsonb)
    where rp.member_match_id = v_user and rp.publication_status = 'approved';
end;
$$;
revoke all on function public.save_member_profile_details(text[],jsonb,jsonb) from public;
grant execute on function public.save_member_profile_details(text[],jsonb,jsonb) to authenticated;

-- Link URLs are protected in the same way as existing social links.
create or replace function public.get_profile_dating_link_presence(p_slug text)
returns jsonb language sql stable security definer set search_path=public
as $$
  select jsonb_build_object(
    'Tinder', coalesce(mp.dating_links->>'Tinder' <> '', false),
    'Bumble', coalesce(mp.dating_links->>'Bumble' <> '', false),
    'Hinge', coalesce(mp.dating_links->>'Hinge' <> '', false),
    'Grindr', coalesce(mp.dating_links->>'Grindr' <> '', false),
    'HER', coalesce(mp.dating_links->>'HER' <> '', false),
    'Feeld', coalesce(mp.dating_links->>'Feeld' <> '', false),
    'Other', coalesce(mp.dating_links->>'Other' <> '', false)
  )
  from public.member_profiles mp
  where mp.public_slug = p_slug and mp.profile_completed_at is not null
  union all
  select jsonb_build_object(
    'Tinder', coalesce(mp.dating_links->>'Tinder' <> '', false),
    'Bumble', coalesce(mp.dating_links->>'Bumble' <> '', false),
    'Hinge', coalesce(mp.dating_links->>'Hinge' <> '', false),
    'Grindr', coalesce(mp.dating_links->>'Grindr' <> '', false),
    'HER', coalesce(mp.dating_links->>'HER' <> '', false),
    'Feeld', coalesce(mp.dating_links->>'Feeld' <> '', false),
    'Other', coalesce(mp.dating_links->>'Other' <> '', false)
  )
  from public.reviewed_people rp join public.member_profiles mp on mp.id=rp.member_match_id
  where rp.public_slug=p_slug and rp.publication_status='approved'
  limit 1;
$$;
revoke all on function public.get_profile_dating_link_presence(text) from public;
grant execute on function public.get_profile_dating_link_presence(text) to anon, authenticated;

create or replace function public.get_member_public_dating_links(p_slug text)
returns jsonb language plpgsql stable security definer set search_path=public
as $$
declare v_links jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in to view dating profile links.'; end if;
  select mp.dating_links into v_links
  from public.member_profiles mp
  where mp.public_slug=p_slug and mp.profile_completed_at is not null;
  if v_links is null then
    select mp.dating_links into v_links
    from public.reviewed_people rp join public.member_profiles mp on mp.id=rp.member_match_id
    where rp.public_slug=p_slug and rp.publication_status='approved'
    limit 1;
  end if;
  return coalesce(v_links,'{}'::jsonb);
end;
$$;
revoke all on function public.get_member_public_dating_links(text) from public;
grant execute on function public.get_member_public_dating_links(text) to authenticated;

create or replace function public.get_reviewed_person_dating_links(p_slug text)
returns jsonb language sql stable security definer set search_path=public
as $$
  select coalesce(mp.dating_links,'{}'::jsonb)
  from public.reviewed_people rp
  join public.member_profiles mp on mp.id=rp.member_match_id
  where rp.public_slug=p_slug and rp.publication_status='approved'
  limit 1;
$$;
revoke all on function public.get_reviewed_person_dating_links(text) from public;
grant execute on function public.get_reviewed_person_dating_links(text) to authenticated;

notify pgrst, 'reload schema';
