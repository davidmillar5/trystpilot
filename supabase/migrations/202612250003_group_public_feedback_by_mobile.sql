-- Group approved public feedback by the private, normalised mobile number.
-- The mobile number is used only inside this function and is never returned.
-- Reviewer-supplied age and town are deliberately excluded from public output.

drop function if exists public.get_public_feedback_for_person(uuid);

create function public.get_public_feedback_for_person(p_person_id uuid)
returns table (
  id uuid,
  category text,
  rating integer,
  headline text,
  body text,
  created_at timestamptz,
  reviewer_display_name text,
  reviewer_profile_slug text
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
      r.reviewer_display_name, r.reviewer_profile_slug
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
