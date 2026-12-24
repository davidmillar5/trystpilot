-- Return a safe potential-match summary to the reviewer after mobile-number grouping.
-- The mobile number remains private; matching is not identity verification.
drop function if exists public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text);

create function public.submit_experience(
  p_first_name text, p_town text, p_category text, p_rating integer,
  p_headline text, p_body text, p_gender text,
  p_latitude double precision, p_longitude double precision,
  p_target_mobile_number text
) returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_person uuid;
  v_matched_member uuid;
  v_slug text;
  v_status text;
  v_mobile text := public.normalise_mobile(p_target_mobile_number);
  v_existing_match boolean := false;
  v_existing_review_count integer := 0;
begin
  if v_user is null then raise exception 'Please sign in before submitting an experience.'; end if;
  if not exists (select 1 from public.member_profile_private where user_id = v_user) then
    raise exception 'Please complete your member profile, including your mobile number, before leaving feedback.';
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

  perform pg_advisory_xact_lock(hashtextextended(v_mobile, 0));

  select mpp.user_id into v_matched_member
  from public.member_profile_private mpp
  where mpp.mobile_normalised = v_mobile
  limit 1;

  select rp.id, rp.public_slug, rp.publication_status
    into v_person, v_slug, v_status
  from public.reviewed_people rp
  join public.reviewed_person_private rpp on rpp.person_id = rp.id
  where public.normalise_mobile(rpp.mobile_number) = v_mobile
  order by rp.created_at asc
  limit 1;

  v_existing_match := v_person is not null;
  if v_existing_match then
    select count(*)::integer into v_existing_review_count
    from public.reviews where person_id = v_person;
  else
    v_slug := lower(regexp_replace(trim(p_first_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
    insert into public.reviewed_people(
      public_first_name,town,public_slug,publication_status,gender,latitude,longitude,member_match_id
    ) values (
      trim(p_first_name),trim(p_town),v_slug,'pending',p_gender,p_latitude,p_longitude,v_matched_member
    ) returning id into v_person;
    insert into public.reviewed_person_private(person_id,full_name,mobile_number)
      values(v_person,trim(p_first_name),trim(p_target_mobile_number));
  end if;

  if v_matched_member is not null then
    update public.reviewed_people
      set member_match_id = coalesce(member_match_id,v_matched_member)
      where id = v_person;
  end if;

  insert into public.reviews(
    author_id,person_id,category,rating,headline,body,status,
    reviewer_display_name,reviewer_is_anonymous,reviewer_profile_slug
  )
  select v_user,v_person,p_category,p_rating,trim(p_headline),trim(p_body),'pending',
    mp.display_name,false,mp.public_slug
  from public.member_profiles mp where mp.id = v_user;

  return jsonb_build_object(
    'person_id', v_person,
    'public_slug', v_slug,
    'potential_match_found', v_existing_match,
    'previous_review_count', v_existing_review_count,
    'profile_is_public', coalesce(v_status = 'approved', false)
  );
end;
$$;

revoke all on function public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text) from public;
grant execute on function public.submit_experience(text,text,text,integer,text,text,text,double precision,double precision,text) to authenticated;
notify pgrst, 'reload schema';
