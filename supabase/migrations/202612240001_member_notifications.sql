-- In-app member notifications for review and profile activity.
create table if not exists public.member_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  notification_type text not null check (notification_type in (
    'review_approved','review_rejected','review_removed','review_received',
    'amendment_approved','amendment_declined','claim_approved','claim_rejected'
  )),
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) between 1 and 500),
  href text not null default '/account',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists member_notifications_user_created_idx
  on public.member_notifications(user_id, created_at desc);
create index if not exists member_notifications_unread_idx
  on public.member_notifications(user_id, created_at desc) where read_at is null;

alter table public.member_notifications enable row level security;
drop policy if exists "Members can read their own notifications" on public.member_notifications;
create policy "Members can read their own notifications"
  on public.member_notifications for select to authenticated
  using (user_id = auth.uid());

create or replace function public.member_mark_notification_read(p_notification_id uuid)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  update public.member_notifications
    set read_at = coalesce(read_at, now())
    where id = p_notification_id and user_id = auth.uid();
end;
$$;

create or replace function public.member_mark_all_notifications_read()
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  update public.member_notifications
    set read_at = now()
    where user_id = auth.uid() and read_at is null;
end;
$$;

revoke all on function public.member_mark_notification_read(uuid) from public, anon;
revoke all on function public.member_mark_all_notifications_read() from public, anon;
grant execute on function public.member_mark_notification_read(uuid) to authenticated;
grant execute on function public.member_mark_all_notifications_read() to authenticated;

-- Notify a reviewer when their submission changes, and the linked profile owner
-- when a review is approved and becomes visible.
create or replace function public.notify_review_status_change()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_owner_id uuid;
  v_slug text;
begin
  if new.status is not distinct from old.status then return new; end if;

  if new.status = 'approved' then
    if new.author_id is not null then
      insert into public.member_notifications(user_id, notification_type, title, message, href)
      values(new.author_id, 'review_approved', 'Your review has been approved',
        'Your review is now published on Trystpilot.', '/account');
    end if;

    select coalesce(member_match_id, claimed_by), public_slug
      into v_owner_id, v_slug
      from public.reviewed_people where id = new.person_id;

    if v_owner_id is not null and v_owner_id is distinct from new.author_id then
      insert into public.member_notifications(user_id, notification_type, title, message, href)
      values(v_owner_id, 'review_received', 'A new review is on your profile',
        'A review has been approved and is now visible on your public profile.',
        '/profile/' || coalesce(v_slug, ''));
    end if;
  elsif new.status = 'rejected' and new.author_id is not null then
    insert into public.member_notifications(user_id, notification_type, title, message, href)
    values(new.author_id, 'review_rejected', 'Your review was not approved',
      'Your review was not approved for publication. Visit your dashboard for information.',
      '/account');
  elsif new.status = 'removed' and new.author_id is not null then
    insert into public.member_notifications(user_id, notification_type, title, message, href)
    values(new.author_id, 'review_removed', 'A published review was removed',
      'A review you submitted is no longer published. Visit your dashboard for details.',
      '/account');
  end if;
  return new;
end;
$$;
drop trigger if exists member_notification_review_status on public.reviews;
create trigger member_notification_review_status
  after update of status on public.reviews
  for each row execute function public.notify_review_status_change();

create or replace function public.notify_amendment_status_change()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status is not distinct from old.status or new.status not in ('approved','declined')
     or new.author_id is null then return new; end if;

  insert into public.member_notifications(user_id, notification_type, title, message, href)
  values(
    new.author_id,
    case when new.status = 'approved' then 'amendment_approved' else 'amendment_declined' end,
    case when new.status = 'approved' then 'Your review change request was approved' else 'Your review change request was declined' end,
    case when new.status = 'approved' then 'The moderation team has approved your request. Sign in to view your review.' else 'The moderation team has declined your request. Sign in to view your review.' end,
    '/account'
  );
  return new;
end;
$$;
drop trigger if exists member_notification_amendment_status on public.review_amendment_requests;
create trigger member_notification_amendment_status
  after update of status on public.review_amendment_requests
  for each row execute function public.notify_amendment_status_change();

create or replace function public.notify_profile_claim_status_change()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status is not distinct from old.status or new.status not in ('approved','rejected') then
    return new;
  end if;

  insert into public.member_notifications(user_id, notification_type, title, message, href)
  values(
    new.claimant_id,
    case when new.status = 'approved' then 'claim_approved' else 'claim_rejected' end,
    case when new.status = 'approved' then 'Your profile claim was approved' else 'Your profile claim was not approved' end,
    case when new.status = 'approved' then 'You can now manage the claimed profile from your account.' else 'Your profile claim was not approved. Contact support if you need help.' end,
    '/account'
  );
  return new;
end;
$$;
drop trigger if exists member_notification_claim_status on public.profile_claims;
create trigger member_notification_claim_status
  after update of status on public.profile_claims
  for each row execute function public.notify_profile_claim_status_change();

revoke all on function public.notify_review_status_change() from public, anon, authenticated;
revoke all on function public.notify_amendment_status_change() from public, anon, authenticated;
revoke all on function public.notify_profile_claim_status_change() from public, anon, authenticated;

notify pgrst, 'reload schema';
