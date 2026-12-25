-- Display all approved feedback associated with the same private mobile-number match.
-- The number is used only inside this security-definer function and is never returned.
-- Names, ages and towns are deliberately not used as matching keys.

create or replace function public.get_public_feedback_for_person(p_person_id uuid)
returns table (
  id uuid,
  category text,
  rating integer,
  headline text,
  body text,
  created_at timestamptz,
  reviewer_display_name text,
  reviewer_profile_slug text,
  reviewed_person_age integer,
  reviewed_person_town text
)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_mobile text;
begin
  select public.normalise_mobile(rpp.mobile_number)
    into v_mobile
  from public.reviewed_people rp
  left join public.reviewed_person_private rpp on rpp.person_id = rp.id
  where rp.id = p_person_id
    and rp.publication_status = 'approved';

  if not found then
    return;
  end if;

  return query
    select r.id, r.category, r.rating, r.headline, r.body, r.created_at,
      r.reviewer_display_name, r.reviewer_profile_slug,
      r.reviewed_person_age, r.reviewed_person_town
    from public.reviews r
    where r.status = 'approved'
      and (
        r.person_id = p_person_id
        or (
          v_mobile is not null
          and exists (
            select 1
            from public.reviewed_people matched_person
            join public.reviewed_person_private matched_private
              on matched_private.person_id = matched_person.id
            where matched_person.id = r.person_id
              and public.normalise_mobile(matched_private.mobile_number) = v_mobile
          )
        )
      )
    order by r.created_at desc;
end;
$$;

revoke all on function public.get_public_feedback_for_person(uuid) from public;
grant execute on function public.get_public_feedback_for_person(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
