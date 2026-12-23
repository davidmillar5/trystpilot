-- Admin-only member account controls with a durable action audit.
-- Published reviews are retained and anonymised when an account is permanently deleted.

alter table public.reviews alter column author_id drop not null;
alter table public.reviews drop constraint if exists reviews_author_id_fkey;
alter table public.reviews
  add constraint reviews_author_id_fkey
  foreign key (author_id) references auth.users(id) on delete set null;

alter table public.review_amendment_requests alter column author_id drop not null;
alter table public.review_amendment_requests drop constraint if exists review_amendment_requests_author_id_fkey;
alter table public.review_amendment_requests
  add constraint review_amendment_requests_author_id_fkey
  foreign key (author_id) references auth.users(id) on delete set null;

-- A deleted former staff member must not block account deletion through moderation metadata.
alter table public.reviews drop constraint if exists reviews_moderated_by_fkey;
alter table public.reviews
  add constraint reviews_moderated_by_fkey
  foreign key (moderated_by) references auth.users(id) on delete set null;

create table if not exists public.member_account_action_log (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid,
  target_email text not null,
  target_display_name text,
  action text not null check (action in ('suspended','reinstated','deleted')),
  reason text not null check (char_length(trim(reason)) between 10 and 1000),
  actor_user_id uuid,
  actor_email text not null,
  created_at timestamptz not null default now()
);
create index if not exists member_account_action_log_created_idx
  on public.member_account_action_log(created_at desc);
alter table public.member_account_action_log enable row level security;

-- Account deletion removes profile media through the Storage API, not direct SQL.
drop policy if exists "Admins can delete member account storage" on storage.objects;
create policy "Admins can delete member account storage"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('member-avatars','member-profile-gallery','claimed-profile-photos')
    and exists (
      select 1 from public.admin_roles ar
      where ar.user_id = auth.uid() and ar.role = 'admin'
    )
  );

drop policy if exists "Admins can read member account action history" on public.member_account_action_log;
create policy "Admins can read member account action history"
  on public.member_account_action_log for select to authenticated
  using (exists (
    select 1 from public.admin_roles ar
    where ar.user_id = auth.uid() and ar.role = 'admin'
  ));

create or replace function public.admin_list_members()
returns table (
  user_id uuid,
  email text,
  display_name text,
  public_slug text,
  profile_completed_at timestamptz,
  joined_at timestamptz,
  banned_until timestamptz,
  account_status text,
  staff_role text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not exists (
    select 1 from public.admin_roles ar
    where ar.user_id = auth.uid() and ar.role = 'admin'
  ) then
    raise exception 'Only administrators can view member account controls.';
  end if;

  return query
  select u.id, u.email::text, mp.display_name, mp.public_slug,
         mp.profile_completed_at, u.created_at, u.banned_until,
         case when u.banned_until is not null and u.banned_until > now()
              then 'suspended' else 'active' end,
         ar.role
  from auth.users u
  left join public.member_profiles mp on mp.id = u.id
  left join public.admin_roles ar on ar.user_id = u.id
  where u.id <> auth.uid()
    and coalesce(ar.role, '') <> 'admin'
  order by u.created_at desc
  limit 500;
end;
$$;

create or replace function public.admin_list_member_account_actions()
returns table (
  id uuid,
  target_user_id uuid,
  target_email text,
  target_display_name text,
  action text,
  reason text,
  actor_email text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth
as $$
begin
  if not exists (
    select 1 from public.admin_roles ar
    where ar.user_id = auth.uid() and ar.role = 'admin'
  ) then
    raise exception 'Only administrators can view account action history.';
  end if;

  return query
  select l.id, l.target_user_id, l.target_email, l.target_display_name,
         l.action, l.reason, l.actor_email, l.created_at
  from public.member_account_action_log l
  order by l.created_at desc
  limit 100;
end;
$$;

create or replace function public.admin_manage_member_account(
  p_user_id uuid,
  p_action text,
  p_reason text
) returns void
language plpgsql
security definer
set search_path = pg_catalog, public, auth
as $$
declare
  v_actor uuid := auth.uid();
  v_actor_email text;
  v_target_email text;
  v_display_name text;
  v_target_role text;
  v_banned_until timestamptz;
  v_log_action text;
begin
  if v_actor is null or not exists (
    select 1 from public.admin_roles ar
    where ar.user_id = v_actor and ar.role = 'admin'
  ) then
    raise exception 'Only administrators can manage member accounts.';
  end if;
  if p_user_id is null or p_user_id = v_actor then
    raise exception 'You cannot suspend or delete your own administrator account here.';
  end if;
  if p_action is null or p_action not in ('suspend','reinstate','delete') then
    raise exception 'Choose a valid account action.';
  end if;
  if p_reason is null or char_length(trim(p_reason)) not between 10 and 1000 then
    raise exception 'Enter a reason between 10 and 1,000 characters.';
  end if;

  select u.email::text, u.banned_until, mp.display_name, ar.role
    into v_target_email, v_banned_until, v_display_name, v_target_role
  from auth.users u
  left join public.member_profiles mp on mp.id = u.id
  left join public.admin_roles ar on ar.user_id = u.id
  where u.id = p_user_id
  for update of u;

  if v_target_email is null then
    raise exception 'The selected account could not be found.';
  end if;
  if v_target_role = 'admin' then
    raise exception 'Administrator accounts cannot be managed from the member directory.';
  end if;

  select u.email::text into v_actor_email from auth.users u where u.id = v_actor;

  if p_action = 'suspend' then
    if v_banned_until is not null and v_banned_until > now() then
      raise exception 'This account is already suspended.';
    end if;
    update auth.users
      set banned_until = '9999-12-31 23:59:59+00'::timestamptz,
          updated_at = now()
      where id = p_user_id;
    delete from auth.sessions where user_id = p_user_id;
    v_log_action := 'suspended';
  elsif p_action = 'reinstate' then
    if v_banned_until is null or v_banned_until <= now() then
      raise exception 'This account is not currently suspended.';
    end if;
    update auth.users
      set banned_until = null,
          updated_at = now()
      where id = p_user_id;
    v_log_action := 'reinstated';
  else
    insert into public.member_account_action_log(
      target_user_id,target_email,target_display_name,action,reason,actor_user_id,actor_email
    ) values (
      p_user_id,v_target_email,v_display_name,'deleted',trim(p_reason),v_actor,v_actor_email
    );
    -- Preserve published review content, but remove the deleted member's public reviewer identity.
    update public.reviews
      set author_id = null,
          reviewer_display_name = null,
          reviewer_is_anonymous = true,
          reviewer_profile_slug = null,
          reviewer_email_verified_at = null
      where author_id = p_user_id;

    -- Remove member-supplied details from any public profile they owned or were matched to.
    delete from public.reviewed_person_gallery
      where person_id in (
        select rp.id from public.reviewed_people rp
        where rp.member_match_id = p_user_id or rp.claimed_by = p_user_id
      );
    update public.reviewed_people
      set member_match_id = null,
          claimed_by = null,
          claim_status = 'unclaimed',
          biography = null,
          interests = '{}',
          social_links = '{}'::jsonb,
          avatar_path = null,
          display_age = null,
          profile_updated_at = now()
      where member_match_id = p_user_id or claimed_by = p_user_id;

    -- Auth-user deletion cascades private account data and member galleries.
    -- Reviews and amendment records remain, with their author links anonymised.
    delete from auth.users where id = p_user_id;
    return;
  end if;

  insert into public.member_account_action_log(
    target_user_id,target_email,target_display_name,action,reason,actor_user_id,actor_email
  ) values (
    p_user_id,v_target_email,v_display_name,v_log_action,trim(p_reason),v_actor,v_actor_email
  );
end;
$$;

revoke all on function public.admin_list_members() from public, anon;
revoke all on function public.admin_list_member_account_actions() from public, anon;
revoke all on function public.admin_manage_member_account(uuid,text,text) from public, anon;
grant execute on function public.admin_list_members() to authenticated;
grant execute on function public.admin_list_member_account_actions() to authenticated;
grant execute on function public.admin_manage_member_account(uuid,text,text) to authenticated;

notify pgrst, 'reload schema';
