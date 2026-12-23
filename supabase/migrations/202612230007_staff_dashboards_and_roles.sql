-- Staff roles and controlled staff assignment for Trystpilot.
alter table public.admin_roles drop constraint if exists admin_roles_role_check;
alter table public.admin_roles
  add constraint admin_roles_role_check
  check (role in ('admin','manager','moderator'));

create or replace function public.admin_set_staff_role(p_email text, p_role text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user_id uuid;
begin
  if not exists (
    select 1 from public.admin_roles
    where user_id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Only an administrator can manage staff access.';
  end if;

  if p_email is null or length(trim(p_email)) < 5 or position('@' in p_email) = 0 then
    raise exception 'Enter a valid account email address.';
  end if;
  if p_role not in ('admin','manager') then
    raise exception 'Choose admin or manager access.';
  end if;

  select id into v_user_id
  from auth.users
  where lower(email) = lower(trim(p_email))
  limit 1;

  if v_user_id is null then
    raise exception 'No Trystpilot account exists with that email. The person must register first.';
  end if;

  insert into public.admin_roles(user_id, role)
  values (v_user_id, p_role)
  on conflict (user_id) do update set role = excluded.role;
end;
$$;

revoke all on function public.admin_set_staff_role(text,text) from public, anon;
grant execute on function public.admin_set_staff_role(text,text) to authenticated;

notify pgrst, 'reload schema';
