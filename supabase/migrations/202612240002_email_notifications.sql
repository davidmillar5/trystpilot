-- Email delivery for every in-app member notification.
-- The actual site URL and webhook secret are stored in Supabase Vault, never in Git.

create extension if not exists pg_net with schema extensions;

alter table public.member_notifications
  add column if not exists email_status text not null default 'pending'
    check (email_status in ('pending','sending','sent','failed')),
  add column if not exists email_sent_at timestamptz,
  add column if not exists email_error text;

create index if not exists member_notifications_email_pending_idx
  on public.member_notifications(created_at)
  where email_status = 'pending';

create or replace function public.dispatch_member_notification_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_site_url text;
  v_webhook_secret text;
begin
  select decrypted_secret into v_site_url
    from vault.decrypted_secrets
    where name = 'trystpilot_site_url'
    limit 1;

  select decrypted_secret into v_webhook_secret
    from vault.decrypted_secrets
    where name = 'trystpilot_notification_webhook_secret'
    limit 1;

  if coalesce(v_site_url, '') = '' or coalesce(v_webhook_secret, '') = '' then
    raise warning 'Trystpilot email notification secrets are not configured in Supabase Vault.';
    return new;
  end if;

  perform net.http_post(
    url := rtrim(v_site_url, '/') || '/api/notifications/email',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-trystpilot-notification-secret', v_webhook_secret
    ),
    body := jsonb_build_object('notification_id', new.id)
  );

  return new;
end;
$$;

drop trigger if exists dispatch_member_notification_email on public.member_notifications;
create trigger dispatch_member_notification_email
  after insert on public.member_notifications
  for each row
  execute function public.dispatch_member_notification_email();

revoke all on function public.dispatch_member_notification_email() from public, anon, authenticated;


-- Use a clear subject/title for new reviews received by profile owners.
create or replace function public.notify_review_status_change()
returns trigger language plpgsql security definer set search_path = public
as $function$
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
      values(v_owner_id, 'review_received', 'New review received',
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
$function$;

-- Make the subject explicit for profile owners receiving a new review.
update public.member_notifications
set title = 'New review received'
where notification_type = 'review_received'
  and title = 'A new review is on your profile';

notify pgrst, 'reload schema';
