-- Optional details supplied by the reviewer about the person in this specific experience.
-- These remain review-level assertions, not verified profile facts.
alter table public.reviews
  add column if not exists reviewed_person_age integer,
  add column if not exists reviewed_person_town text;

alter table public.review_drafts
  add column if not exists person_age integer;

alter table public.reviews
  drop constraint if exists reviews_reviewed_person_age_range;
alter table public.reviews
  add constraint reviews_reviewed_person_age_range
  check (reviewed_person_age is null or reviewed_person_age between 18 and 120);

-- Replace the current mobile-number-aware submission RPC with an optional age argument.
drop function if exists public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text);

create or replace function public.submit_experience(
  p_first_name text, p_town text, p_category text, p_rating integer,
  p_headline text, p_body text, p_gender text,
  p_latitude double precision, p_longitude double precision,
  p_target_mobile_number text, p_person_age integer default null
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
  if p_person_age is not null and p_person_age not between 18 and 120 then raise exception 'Age must be between 18 and 120, or left blank.'; end if;
  if p_category not in ('Dating','Relationships','Casual & Hookups') then raise exception 'Choose a valid experience category.'; end if;
  if p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5.'; end if;
  if p_headline is null or char_length(trim(p_headline)) not between 5 and 120 then raise exception 'Your headline must be 5–120 characters.'; end if;
  if p_body is null or char_length(trim(p_body)) not between 20 and 3000 then raise exception 'Your experience must be 20–3,000 characters.'; end if;
  if p_gender not in ('Woman','Man','Non-binary','Prefer not to say') and p_gender is not null then raise exception 'Choose a valid gender option.'; end if;
  if (p_latitude is null) <> (p_longitude is null) then raise exception 'Location coordinates must be supplied together.'; end if;

  select mpp.user_id into v_matched_member from public.member_profile_private mpp where mpp.mobile_normalised = v_mobile limit 1;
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

  insert into public.reviews(author_id,person_id,category,rating,headline,body,status,reviewer_display_name,reviewer_is_anonymous,reviewer_profile_slug,reviewed_person_age,reviewed_person_town)
  select v_user, v_person, p_category, p_rating, trim(p_headline), trim(p_body), 'pending', mp.display_name, false, mp.public_slug,
    p_person_age, nullif(nullif(trim(p_town), 'Location not added'), '')
  from public.member_profiles mp where mp.id = v_user;
  return v_person;
end;
$$;
revoke all on function public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text,integer) from public;
grant execute on function public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text,integer) to authenticated;

notify pgrst, 'reload schema';
