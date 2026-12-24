-- Duplicate review checks, secure social-link retrieval, and town-search support.
alter table public.reviews add column if not exists potential_duplicate boolean not null default false;

create or replace function public.check_potential_duplicate(p_mobile_number text)
returns table (matched boolean, previous_review_count integer)
language plpgsql security definer set search_path=public,extensions
as $$
declare v_mobile text := public.normalise_mobile(p_mobile_number); v_person uuid;
begin
 if auth.uid() is null then raise exception 'Sign in to check a potential duplicate.'; end if;
 if char_length(v_mobile) not between 10 and 15 then return query select false,0; return; end if;
 select rp.id into v_person from public.reviewed_people rp
 join public.reviewed_person_private rpp on rpp.person_id=rp.id
 where public.normalise_mobile(rpp.mobile_number)=v_mobile order by rp.created_at asc limit 1;
 if v_person is null then return query select false,0;
 else return query select true,(select count(*)::integer from public.reviews r where r.person_id=v_person); end if;
end $$;
revoke all on function public.check_potential_duplicate(text) from public;
grant execute on function public.check_potential_duplicate(text) to authenticated;

create or replace function public.mark_latest_review_potential_duplicate(p_person_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
declare v_user uuid := auth.uid(); v_review uuid;
begin
 if v_user is null then raise exception 'Sign in required.'; end if;
 select id into v_review from public.reviews
 where author_id=v_user and person_id=p_person_id
 order by created_at desc limit 1;
 if v_review is null then raise exception 'Submitted review could not be found.'; end if;
 update public.reviews set potential_duplicate=true,status='pending',
 moderation_note='Potential duplicate: reviewer was warned that this mobile number already has reviews and chose to continue.',
 moderated_at=null,moderated_by=null where id=v_review;
end $$;
revoke all on function public.mark_latest_review_potential_duplicate(uuid) from public;
grant execute on function public.mark_latest_review_potential_duplicate(uuid) to authenticated;

-- Public profile RPCs reveal social links only to authenticated members.
create or replace function public.get_member_public_profile(p_slug text)
returns table (
 display_name text, biography text, avatar_path text, contribution_count bigint,
 contributor_badge text, interests text[], social_links jsonb, age integer,
 hide_age boolean, town text, email_verified boolean
) language sql stable security definer set search_path=public
as $$
 select mp.display_name,mp.biography,mp.avatar_path,
 count(r.id) filter(where r.status='approved'),
 case when count(r.id) filter(where r.status='approved')>=25 then 'Community Champion'
 when count(r.id) filter(where r.status='approved')>=10 then 'Trusted Contributor'
 when count(r.id) filter(where r.status='approved')>=3 then 'Helpful Contributor' else null end,
 mp.interests,case when auth.uid() is not null then mp.social_links else null end,
 case when coalesce(mp.hide_age,false) then null else date_part('year',age(current_date,mpp.date_of_birth))::integer end,
 coalesce(mp.hide_age,false),mp.town,(u.email_confirmed_at is not null)
 from public.member_profiles mp join auth.users u on u.id=mp.id
 left join public.member_profile_private mpp on mpp.user_id=mp.id
 left join public.reviews r on r.author_id=mp.id
 where mp.public_slug=p_slug and mp.profile_completed_at is not null
 and nullif(trim(mp.town),'') is not null and u.email_confirmed_at is not null
 group by mp.id,mp.display_name,mp.biography,mp.avatar_path,mp.interests,mp.social_links,mp.hide_age,mpp.date_of_birth,u.email_confirmed_at;
$$;

create or replace function public.get_member_public_profile_for_person(p_person_id uuid)
returns table (
 display_name text, biography text, avatar_path text, contribution_count bigint,
 contributor_badge text, interests text[], social_links jsonb, age integer,
 hide_age boolean, town text, email_verified boolean
) language sql stable security definer set search_path=public
as $$
 select mp.display_name,mp.biography,mp.avatar_path,
 count(r.id) filter(where r.status='approved'),
 case when count(r.id) filter(where r.status='approved')>=25 then 'Community Champion'
 when count(r.id) filter(where r.status='approved')>=10 then 'Trusted Contributor'
 when count(r.id) filter(where r.status='approved')>=3 then 'Helpful Contributor' else null end,
 mp.interests,case when auth.uid() is not null then mp.social_links else null end,
 case when coalesce(mp.hide_age,false) then null else date_part('year',age(current_date,mpp.date_of_birth))::integer end,
 coalesce(mp.hide_age,false),mp.town,(u.email_confirmed_at is not null)
 from public.reviewed_people rp join public.member_profiles mp on mp.id=rp.member_match_id
 join auth.users u on u.id=mp.id left join public.member_profile_private mpp on mpp.user_id=mp.id
 left join public.reviews r on r.author_id=mp.id
 where rp.id=p_person_id and rp.publication_status='approved' and mp.profile_completed_at is not null
 and nullif(trim(mp.town),'') is not null and u.email_confirmed_at is not null
 group by mp.id,mp.display_name,mp.biography,mp.avatar_path,mp.interests,mp.social_links,mp.hide_age,mpp.date_of_birth,u.email_confirmed_at;
$$;
grant execute on function public.get_member_public_profile(text) to anon,authenticated;
grant execute on function public.get_member_public_profile_for_person(uuid) to anon,authenticated;

-- Social links on reviewed-person records are not available through direct table reads.
revoke select on public.reviewed_people from anon,authenticated;
grant select(id,public_first_name,town,public_slug,claimed_by,claim_status,created_at,publication_status,gender,latitude,longitude,member_match_id,biography,display_age,interests,avatar_path) on public.reviewed_people to anon,authenticated;

create or replace function public.get_reviewed_person_social_links(p_slug text)
returns jsonb language plpgsql stable security definer set search_path=public
as $$
declare v_links jsonb;
begin
 if auth.uid() is null then raise exception 'Sign in to view social links.'; end if;
 select social_links into v_links from public.reviewed_people
 where public_slug=p_slug and publication_status='approved';
 return coalesce(v_links,'{}'::jsonb);
end $$;
revoke all on function public.get_reviewed_person_social_links(text) from public;
grant execute on function public.get_reviewed_person_social_links(text) to authenticated;

create or replace function public.get_profile_social_link_presence(p_slug text)
returns jsonb language sql stable security definer set search_path=public
as $$
 select jsonb_build_object(
  'Instagram',coalesce((mp.social_links->>'Instagram') is not null and mp.social_links->>'Instagram'<>'',false) or coalesce((rp.social_links->>'Instagram') is not null and rp.social_links->>'Instagram'<>'',false),
  'Facebook',coalesce((mp.social_links->>'Facebook') is not null and mp.social_links->>'Facebook'<>'',false) or coalesce((rp.social_links->>'Facebook') is not null and rp.social_links->>'Facebook'<>'',false),
  'TikTok',coalesce((mp.social_links->>'TikTok') is not null and mp.social_links->>'TikTok'<>'',false) or coalesce((rp.social_links->>'TikTok') is not null and rp.social_links->>'TikTok'<>'',false),
  'Snapchat',coalesce((mp.social_links->>'Snapchat') is not null and mp.social_links->>'Snapchat'<>'',false) or coalesce((rp.social_links->>'Snapchat') is not null and rp.social_links->>'Snapchat'<>'',false),
  'X',coalesce((mp.social_links->>'X') is not null and mp.social_links->>'X'<>'',false) or coalesce((rp.social_links->>'X') is not null and rp.social_links->>'X'<>'',false)
 )
 from (select 1) seed
 left join public.reviewed_people rp on rp.public_slug=p_slug and rp.publication_status='approved'
 left join public.member_profiles mp on mp.id=rp.member_match_id or (rp.id is null and mp.public_slug=p_slug and mp.profile_completed_at is not null)
$$;
revoke all on function public.get_profile_social_link_presence(text) from public;
grant execute on function public.get_profile_social_link_presence(text) to anon,authenticated;
notify pgrst,'reload schema';
