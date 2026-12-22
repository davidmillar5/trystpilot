-- Allow signed-in members to review an already published profile.
-- Guest submissions will use a separate email-verification workflow once mail delivery is configured.

create or replace function public.submit_review_for_profile(
  p_person_id uuid,
  p_category text,
  p_rating integer,
  p_headline text,
  p_body text
) returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_review_id uuid;
begin
  if v_user_id is null then
    raise exception 'Please sign in before submitting a review.';
  end if;
  if not exists (
    select 1 from public.reviewed_people
    where id = p_person_id and publication_status = 'approved'
  ) then
    raise exception 'This profile is not available for review.';
  end if;
  if p_category not in ('Dating','Relationships','Casual & Hookups') then
    raise exception 'Choose a valid experience category.';
  end if;
  if p_rating not between 1 and 5 then
    raise exception 'Choose a rating from 1 to 5.';
  end if;
  if p_headline is null or char_length(trim(p_headline)) not between 5 and 120 then
    raise exception 'Your headline must be 5–120 characters.';
  end if;
  if p_body is null or char_length(trim(p_body)) not between 20 and 3000 then
    raise exception 'Your experience must be 20–3,000 characters.';
  end if;

  insert into public.reviews
    (author_id, person_id, category, rating, headline, body, status)
  values
    (v_user_id, p_person_id, p_category, p_rating, trim(p_headline), trim(p_body), 'pending')
  returning id into v_review_id;

  return v_review_id;
end;
$$;

revoke all on function public.submit_review_for_profile(uuid,text,integer,text,text) from public;
grant execute on function public.submit_review_for_profile(uuid,text,integer,text,text) to authenticated;
