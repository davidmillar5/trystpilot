-- Keep an unclaimed reviewed-person profile publicly available whenever it has
-- at least one approved review. This is enforced in the database so it does not
-- depend on a particular moderation UI/API version being deployed.

create or replace function public.sync_reviewed_person_publication_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_person_id uuid;
  v_status text;
begin
  if tg_op = 'DELETE' then
    v_person_id := old.person_id;
  else
    v_person_id := new.person_id;
  end if;

  select case
    when coalesce(bool_or(r.status = 'approved'), false) then 'approved'
    when coalesce(bool_or(r.status = 'pending'), false) then 'pending'
    else 'rejected'
  end
  into v_status
  from public.reviews r
  where r.person_id = v_person_id;

  update public.reviewed_people
  set publication_status = v_status
  where id = v_person_id;

  if tg_op = 'UPDATE' and old.person_id is distinct from new.person_id then
    select case
      when coalesce(bool_or(r.status = 'approved'), false) then 'approved'
      when coalesce(bool_or(r.status = 'pending'), false) then 'pending'
      else 'rejected'
    end
    into v_status
    from public.reviews r
    where r.person_id = old.person_id;

    update public.reviewed_people
    set publication_status = v_status
    where id = old.person_id;
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

drop trigger if exists sync_reviewed_person_publication_status on public.reviews;
create trigger sync_reviewed_person_publication_status
after insert or update of status, person_id or delete
on public.reviews
for each row
execute function public.sync_reviewed_person_publication_status();

-- Repair profiles created before this safeguard was installed.
update public.reviewed_people rp
set publication_status = case
  when exists (
    select 1 from public.reviews r
    where r.person_id = rp.id and r.status = 'approved'
  ) then 'approved'
  when exists (
    select 1 from public.reviews r
    where r.person_id = rp.id and r.status = 'pending'
  ) then 'pending'
  else 'rejected'
end
where exists (
  select 1 from public.reviews r where r.person_id = rp.id
);

notify pgrst, 'reload schema';
