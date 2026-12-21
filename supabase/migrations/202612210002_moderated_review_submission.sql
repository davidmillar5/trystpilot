-- Add a moderated, authenticated review-submission workflow.
-- Profiles created through submissions remain private until staff approval.

alter table public.reviewed_people
  add column if not exists publication_status text not null default 'pending'
  check (publication_status in ('pending','approved','rejected'));

drop policy if exists "Public can view reviewed-person public profiles" on public.reviewed_people;
create policy "Public can view approved reviewed-person profiles"
on public.reviewed_people for select to anon, authenticated
using (publication_status = 'approved' or public.is_staff());

create or replace function public.submit_experience(
  p_first_name text,
  p_town text,
  p_category text,
  p_rating integer,
  p_headline text,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user_id uuid := auth.uid();
  v_person_id uuid;
  v_slug text;
begin
  if v_user_id is null then
    raise exception 'Please sign in before submitting an experience.';
  end if;

  if p_first_name is null or char_length(trim(p_first_name)) not between 1 and 40 then
    raise exception 'Enter a first name (1–40 characters).';
  end if;
  if p_town is null or char_length(trim(p_town)) not between 1 and 80 then
    raise exception 'Enter a town or city (1–80 characters).';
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

  v_slug := lower(regexp_replace(trim(p_first_name), '[^a-zA-Z0-9]+', '-', 'g'))
            || '-' || substr(gen_random_uuid()::text, 1, 8);

  insert into public.reviewed_people
    (public_first_name, town, public_slug, publication_status)
  values
    (trim(p_first_name), trim(p_town), v_slug, 'pending')
  returning id into v_person_id;

  insert into public.reviews
    (author_id, person_id, category, rating, headline, body, status)
  values
    (v_user_id, v_person_id, p_category, p_rating, trim(p_headline), trim(p_body), 'pending');

  return v_person_id;
end;
$$;

revoke all on function public.submit_experience(text,text,text,integer,text,text) from public;
grant execute on function public.submit_experience(text,text,text,integer,text,text) to authenticated;
