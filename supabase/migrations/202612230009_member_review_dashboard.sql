-- Allow members to edit only their own reviews while they are still pending moderation.
create or replace function public.member_update_own_pending_review(
  p_review_id uuid,
  p_category text,
  p_rating integer,
  p_headline text,
  p_body text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Please sign in to edit your review.';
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
    raise exception 'Your review must be 20–3,000 characters.';
  end if;

  update public.reviews
  set category = p_category,
      rating = p_rating,
      headline = trim(p_headline),
      body = trim(p_body)
  where id = p_review_id
    and author_id = auth.uid()
    and status = 'pending';

  if not found then
    raise exception 'Only your own pending reviews can be edited. Published or rejected reviews cannot be changed here.';
  end if;
end;
$$;

revoke all on function public.member_update_own_pending_review(uuid,text,integer,text,text) from public, anon;
grant execute on function public.member_update_own_pending_review(uuid,text,integer,text,text) to authenticated;
notify pgrst, 'reload schema';
