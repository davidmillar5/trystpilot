-- Public member profiles require a recognised town and verified email.
alter table public.member_profiles add column if not exists town text;

-- Preserve an already-published town for members previously matched to a public
-- reviewed-person record. Members without a known town must complete onboarding.
update public.member_profiles mp
set town = rp.town
from public.reviewed_people rp
where rp.member_match_id = mp.id
  and mp.town is null
  and nullif(trim(rp.town), '') is not null;

create index if not exists member_profiles_public_town_idx on public.member_profiles (lower(town)) where town is not null;

create or replace function public.save_member_profile_with_town(
  p_display_name text, p_mobile_number text, p_biography text, p_town text
) returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_member_slug text;
  v_public_slug text;
  v_mobile text;
  v_person_id uuid;
  v_town text := trim(coalesce(p_town,''));
begin
  if v_user is null then raise exception 'Please sign in to create your profile.'; end if;
  if not exists (select 1 from auth.users u where u.id = v_user and u.email_confirmed_at is not null) then
    raise exception 'Please confirm your email address before publishing your profile.';
  end if;
  if p_display_name is null or char_length(trim(p_display_name)) not between 1 and 60 then
    raise exception 'Your display name must be 1–60 characters.';
  end if;
  if char_length(v_town) not between 2 and 80 then raise exception 'Choose your town or city from the suggestions.'; end if;
  v_mobile := public.normalise_mobile(p_mobile_number);
  if char_length(v_mobile) not between 10 and 15 then raise exception 'Enter a valid mobile number, including the country code if outside the UK.'; end if;
  if p_biography is not null and char_length(p_biography) > 500 then raise exception 'Your bio must be 500 characters or fewer.'; end if;

  v_member_slug := lower(regexp_replace(trim(p_display_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(v_user::text, 1, 8);
  update public.member_profiles set display_name=trim(p_display_name), public_slug=v_member_slug,
    biography=coalesce(trim(p_biography),''), town=v_town, profile_completed_at=now()
    where id=v_user;
  if not found then
    insert into public.member_profiles(id,display_name,public_slug,biography,town,profile_completed_at)
    values(v_user,trim(p_display_name),v_member_slug,coalesce(trim(p_biography),''),v_town,now());
  end if;

  insert into public.member_profile_private(user_id,mobile_number,mobile_confirmed_by_member)
  values(v_user,trim(p_mobile_number),true)
  on conflict(user_id) do update set mobile_number=excluded.mobile_number,mobile_confirmed_by_member=true,updated_at=now();

  select rp.id,rp.public_slug into v_person_id,v_public_slug
  from public.reviewed_people rp
  join public.reviewed_person_private rpp on rpp.person_id=rp.id
  where public.normalise_mobile(rpp.mobile_number)=v_mobile
    and rp.publication_status='approved'
    and (rp.claimed_by is null or rp.claimed_by=v_user)
    and (rp.member_match_id is null or rp.member_match_id=v_user)
  order by rp.created_at asc limit 1;

  if v_person_id is not null then
    update public.reviewed_people set member_match_id=v_user, biography=coalesce(trim(p_biography),''),
      town=v_town where id=v_person_id;
    update public.reviewed_people set member_match_id=null where member_match_id=v_user and id<>v_person_id;
  else
    v_public_slug:=v_member_slug;
    update public.reviewed_people set member_match_id=null where member_match_id=v_user;
  end if;
  update public.reviews set reviewer_profile_slug=v_public_slug where author_id=v_user;
  return v_public_slug;
end;
$$;
revoke all on function public.save_member_profile_with_town(text,text,text,text) from public;
grant execute on function public.save_member_profile_with_town(text,text,text,text) to authenticated;

drop function if exists public.get_member_public_profile(text);
create function public.get_member_public_profile(p_slug text)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text,
  interests text[], social_links jsonb, age integer, hide_age boolean,
  town text, email_verified boolean
)
language sql stable security definer set search_path = public
as $$
  select mp.display_name,mp.biography,mp.avatar_path,
    count(r.id) filter(where r.status='approved'),
    case when count(r.id) filter(where r.status='approved')>=25 then 'Community Champion'
      when count(r.id) filter(where r.status='approved')>=10 then 'Trusted Contributor'
      when count(r.id) filter(where r.status='approved')>=3 then 'Helpful Contributor' else null end,
    mp.interests,mp.social_links,
    case when coalesce(mp.hide_age,false) then null else date_part('year',age(current_date,mpp.date_of_birth))::integer end,
    coalesce(mp.hide_age,false),mp.town,(u.email_confirmed_at is not null)
  from public.member_profiles mp
  join auth.users u on u.id=mp.id
  left join public.member_profile_private mpp on mpp.user_id=mp.id
  left join public.reviews r on r.author_id=mp.id
  where mp.public_slug=p_slug and mp.profile_completed_at is not null and nullif(trim(mp.town),'') is not null
    and u.email_confirmed_at is not null
  group by mp.id,mp.display_name,mp.biography,mp.avatar_path,mp.interests,mp.social_links,mp.hide_age,mpp.date_of_birth,u.email_confirmed_at;
$$;

drop function if exists public.get_member_public_profile_for_person(uuid);
create function public.get_member_public_profile_for_person(p_person_id uuid)
returns table (
  display_name text, biography text, avatar_path text,
  contribution_count bigint, contributor_badge text,
  interests text[], social_links jsonb, age integer, hide_age boolean,
  town text, email_verified boolean
)
language sql stable security definer set search_path = public
as $$
  select mp.display_name,mp.biography,mp.avatar_path,
    count(r.id) filter(where r.status='approved'),
    case when count(r.id) filter(where r.status='approved')>=25 then 'Community Champion'
      when count(r.id) filter(where r.status='approved')>=10 then 'Trusted Contributor'
      when count(r.id) filter(where r.status='approved')>=3 then 'Helpful Contributor' else null end,
    mp.interests,mp.social_links,
    case when coalesce(mp.hide_age,false) then null else date_part('year',age(current_date,mpp.date_of_birth))::integer end,
    coalesce(mp.hide_age,false),mp.town,(u.email_confirmed_at is not null)
  from public.reviewed_people rp
  join public.member_profiles mp on mp.id=rp.member_match_id
  join auth.users u on u.id=mp.id
  left join public.member_profile_private mpp on mpp.user_id=mp.id
  left join public.reviews r on r.author_id=mp.id
  where rp.id=p_person_id and rp.publication_status='approved'
    and mp.profile_completed_at is not null and nullif(trim(mp.town),'') is not null
    and u.email_confirmed_at is not null
  group by mp.id,mp.display_name,mp.biography,mp.avatar_path,mp.interests,mp.social_links,mp.hide_age,mpp.date_of_birth,u.email_confirmed_at;
$$;
grant execute on function public.get_member_public_profile(text) to anon,authenticated;
grant execute on function public.get_member_public_profile_for_person(uuid) to anon,authenticated;

create or replace function public.search_public_member_profiles(p_name text default null,p_town text default null)
returns table (display_name text,town text,public_slug text,email_verified boolean,contribution_count bigint)
language sql stable security definer set search_path=public
as $$
  select mp.display_name,mp.town,mp.public_slug,true,
    count(r.id) filter(where r.status='approved')
  from public.member_profiles mp
  join auth.users u on u.id=mp.id
  left join public.reviews r on r.author_id=mp.id
  where u.email_confirmed_at is not null and mp.profile_completed_at is not null
    and nullif(trim(mp.town),'') is not null and nullif(trim(mp.public_slug),'') is not null
    and (coalesce(trim(p_name),'')='' or mp.display_name ilike '%'||trim(p_name)||'%')
    and (coalesce(trim(p_town),'')='' or mp.town ilike '%'||trim(p_town)||'%')
  group by mp.id,mp.display_name,mp.town,mp.public_slug
  order by mp.display_name;
$$;
revoke all on function public.search_public_member_profiles(text,text) from public;
grant execute on function public.search_public_member_profiles(text,text) to anon,authenticated;
notify pgrst,'reload schema';
