-- Optional date of birth with private storage and public age-only display.
alter table public.member_profile_private
  add column if not exists date_of_birth date;

alter table public.member_profiles
  add column if not exists hide_age boolean not null default false;

create or replace function public.save_member_profile_privacy(
  p_date_of_birth date default null,
  p_hide_age boolean default false
) returns void
language plpgsql security definer set search_path = public
as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Please sign in to update your profile.'; end if;
  if p_date_of_birth is not null and p_date_of_birth > current_date then
    raise exception 'Date of birth cannot be in the future.';
  end if;
  update public.member_profile_private
    set date_of_birth = p_date_of_birth, updated_at = now()
    where user_id = v_user;
  if not found then
    raise exception 'Please save your required mobile number before adding optional profile details.';
  end if;
  update public.member_profiles
    set hide_age = coalesce(p_hide_age, false)
    where id = v_user;
  if not found then raise exception 'Please save your basic profile first.'; end if;
end;
$$;
revoke all on function public.save_member_profile_privacy(date,boolean) from public;
grant execute on function public.save_member_profile_privacy(date,boolean) to authenticated;

-- Public profile RPCs return a calculated age only, never the date of birth.
drop function if exists public.get_member_public_profile(text);
create function public.get_member_public_profile(p_slug text)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text,
  interests text[], social_links jsonb, age integer, hide_age boolean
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
    mp.interests, mp.social_links,
    case when mp.hide_age or mpp.date_of_birth is null then null
      else extract(year from age(current_date, mpp.date_of_birth))::integer end,
    mp.hide_age
  from public.member_profiles mp
  left join public.member_profile_private mpp on mpp.user_id = mp.id
  left join public.reviews r on r.author_id = mp.id
  where mp.public_slug = p_slug and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path, mp.interests,
    mp.social_links, mp.hide_age, mpp.date_of_birth;
$$;

drop function if exists public.get_member_public_profile_for_person(uuid);
create function public.get_member_public_profile_for_person(p_person_id uuid)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text,
  interests text[], social_links jsonb, age integer, hide_age boolean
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
    mp.interests, mp.social_links,
    case when mp.hide_age or mpp.date_of_birth is null then null
      else extract(year from age(current_date, mpp.date_of_birth))::integer end,
    mp.hide_age
  from public.reviewed_people rp
  join public.member_profiles mp on mp.id = rp.member_match_id
  left join public.member_profile_private mpp on mpp.user_id = mp.id
  left join public.reviews r on r.author_id = mp.id
  where rp.id = p_person_id and rp.publication_status = 'approved'
    and mp.profile_completed_at is not null
  group by mp.id, mp.display_name, mp.biography, mp.avatar_path, mp.interests,
    mp.social_links, mp.hide_age, mpp.date_of_birth;
$$;
grant execute on function public.get_member_public_profile(text) to anon, authenticated;
grant execute on function public.get_member_public_profile_for_person(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
