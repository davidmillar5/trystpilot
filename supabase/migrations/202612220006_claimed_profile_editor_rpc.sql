-- Secure owner-only claimed-profile editor.
create or replace function public.update_claimed_profile(
  p_person_id uuid,
  p_date_of_birth date,
  p_biography text default null,
  p_interests text[] default '{}',
  p_social_links jsonb default '{}'::jsonb
) returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_age integer;
  v_link_count integer;
begin
  if auth.uid() is null or not exists (
    select 1 from public.reviewed_people
    where id = p_person_id and claimed_by = auth.uid() and claim_status = 'claimed'
  ) then
    raise exception 'You do not have permission to edit this profile.';
  end if;
  if p_date_of_birth is null or p_date_of_birth > current_date then
    raise exception 'Enter a valid date of birth.';
  end if;
  v_age := date_part('year', age(current_date, p_date_of_birth))::integer;
  if v_age < 18 or v_age > 110 then
    raise exception 'You must be at least 18 to claim a profile.';
  end if;
  if p_biography is not null and char_length(p_biography) > 500 then
    raise exception 'Your bio must be 500 characters or fewer.';
  end if;
  if coalesce(cardinality(p_interests), 0) > 12
     or exists (select 1 from unnest(coalesce(p_interests, '{}'::text[])) i where char_length(trim(i)) not between 1 and 30) then
    raise exception 'Choose up to 12 interests, each no longer than 30 characters.';
  end if;
  if p_social_links is null or jsonb_typeof(p_social_links) <> 'object' then
    raise exception 'Social links must be supplied as a list.';
  end if;
  select count(*) into v_link_count from jsonb_each_text(p_social_links);
  if v_link_count > 5 or exists (
    select 1 from jsonb_each_text(p_social_links) e
    where char_length(e.key) > 30 or e.value !~ '^https://'
  ) then
    raise exception 'Use up to five secure https social links.';
  end if;

  update public.reviewed_people
  set display_age = v_age,
      biography = nullif(trim(coalesce(p_biography, '')), ''),
      interests = coalesce(p_interests, '{}'),
      social_links = p_social_links,
      profile_updated_at = now()
  where id = p_person_id and claimed_by = auth.uid();

  insert into public.reviewed_person_profile_private(person_id, date_of_birth, updated_at)
  values (p_person_id, p_date_of_birth, now())
  on conflict (person_id) do update
    set date_of_birth = excluded.date_of_birth, updated_at = now();
end;
$$;

revoke all on function public.update_claimed_profile(uuid,date,text,text[],jsonb) from public;
grant execute on function public.update_claimed_profile(uuid,date,text,text[],jsonb) to authenticated;
