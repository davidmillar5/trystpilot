-- Add an optional self-described gender field and searchable approved-profile filters.
alter table public.reviewed_people add column if not exists gender text
  check (gender is null or gender in ('Woman','Man','Non-binary','Prefer not to say'));

create extension if not exists pg_trgm;

create index if not exists reviewed_people_first_name_search_idx on public.reviewed_people using gin (public_first_name gin_trgm_ops);
create index if not exists reviewed_people_town_search_idx on public.reviewed_people using gin (town gin_trgm_ops);

create or replace function public.submit_experience(
  p_first_name text, p_town text, p_category text, p_rating integer,
  p_headline text, p_body text, p_gender text default null
) returns uuid
language plpgsql security definer set search_path = public, extensions
as $$
declare v_user_id uuid := auth.uid(); v_person_id uuid; v_slug text;
begin
  if v_user_id is null then raise exception 'Please sign in before submitting an experience.'; end if;
  if p_first_name is null or char_length(trim(p_first_name)) not between 1 and 40 then raise exception 'Enter a first name (1–40 characters).'; end if;
  if p_town is null or char_length(trim(p_town)) not between 1 and 80 then raise exception 'Enter a town or city (1–80 characters).'; end if;
  if p_category not in ('Dating','Relationships','Casual & Hookups') then raise exception 'Choose a valid experience category.'; end if;
  if p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5.'; end if;
  if p_headline is null or char_length(trim(p_headline)) not between 5 and 120 then raise exception 'Your headline must be 5–120 characters.'; end if;
  if p_body is null or char_length(trim(p_body)) not between 20 and 3000 then raise exception 'Your experience must be 20–3,000 characters.'; end if;
  if p_gender not in ('Woman','Man','Non-binary','Prefer not to say') and p_gender is not null then raise exception 'Choose a valid gender option.'; end if;
  v_slug := lower(regexp_replace(trim(p_first_name), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 8);
  insert into public.reviewed_people(public_first_name,town,public_slug,publication_status,gender)
  values(trim(p_first_name),trim(p_town),v_slug,'pending',p_gender) returning id into v_person_id;
  insert into public.reviews(author_id,person_id,category,rating,headline,body,status)
  values(v_user_id,v_person_id,p_category,p_rating,trim(p_headline),trim(p_body),'pending');
  return v_person_id;
end;
$$;
revoke all on function public.submit_experience(text,text,text,integer,text,text,text) from public;
grant execute on function public.submit_experience(text,text,text,integer,text,text,text) to authenticated;
