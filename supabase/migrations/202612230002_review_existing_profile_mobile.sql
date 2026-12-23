alter table public.reviews add column if not exists reviewer_profile_slug text;

-- Require a target mobile number when reviewing an already-listed profile.
create or replace function public.submit_review_for_profile_with_mobile(
  p_person_id uuid,
  p_category text,
  p_rating integer,
  p_headline text,
  p_body text,
  p_target_mobile_number text
) returns uuid
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_review uuid;
  v_mobile text := public.normalise_mobile(p_target_mobile_number);
begin
  if v_user is null then raise exception 'Please sign in before submitting a review.'; end if;
  if not exists (select 1 from public.member_profile_private where user_id = v_user) then
    raise exception 'Please complete your member profile, including your mobile number, before leaving a review.';
  end if;
  if char_length(v_mobile) not between 10 and 15 then raise exception 'Enter the mobile number of the person you are reviewing.'; end if;
  if exists (select 1 from public.member_profile_private where user_id = v_user and mobile_normalised = v_mobile) then
    raise exception 'You cannot review yourself.';
  end if;
  if not exists (select 1 from public.reviewed_people where id = p_person_id and publication_status = 'approved') then
    raise exception 'This profile is not available for review.';
  end if;
  if exists (select 1 from public.reviewed_people where id = p_person_id and claimed_by = v_user) then
    raise exception 'You cannot review your own profile.';
  end if;
  if not exists (
    select 1 from public.reviewed_person_private
    where person_id = p_person_id and public.normalise_mobile(mobile_number) = v_mobile
  ) then
    raise exception 'That mobile number does not match this profile. Please check the number and try again.';
  end if;
  if p_category not in ('Dating','Relationships','Casual & Hookups') then raise exception 'Choose a valid experience category.'; end if;
  if p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5.'; end if;
  if p_headline is null or char_length(trim(p_headline)) not between 5 and 120 then raise exception 'Your headline must be 5–120 characters.'; end if;
  if p_body is null or char_length(trim(p_body)) not between 20 and 3000 then raise exception 'Your experience must be 20–3,000 characters.'; end if;

  insert into public.reviews(author_id,person_id,category,rating,headline,body,status,reviewer_display_name,reviewer_is_anonymous,reviewer_profile_slug)
  select v_user,p_person_id,p_category,p_rating,trim(p_headline),trim(p_body),'pending',mp.display_name,false,mp.public_slug
  from public.member_profiles mp where mp.id = v_user
  returning id into v_review;
  return v_review;
end;
$$;
revoke all on function public.submit_review_for_profile_with_mobile(uuid,text,integer,text,text,text) from public;
grant execute on function public.submit_review_for_profile_with_mobile(uuid,text,integer,text,text,text) to authenticated;
