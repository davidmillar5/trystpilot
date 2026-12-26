-- Member email notification preferences and moderated profile-owner responses.
alter table public.member_profiles
  add column if not exists email_notification_preferences jsonb not null default '{"review_approved":false,"review_rejected":false,"review_removed":false,"review_received":false,"amendment_approved":false,"amendment_declined":false,"claim_approved":false,"claim_rejected":false,"review_response":false}'::jsonb;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $function$
begin
  insert into public.member_profiles (id, display_name, email_notification_preferences)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', 'Member'),
    coalesce(new.raw_user_meta_data->'email_notification_preferences',
      '{"review_approved":false,"review_rejected":false,"review_removed":false,"review_received":false,"amendment_approved":false,"amendment_declined":false,"claim_approved":false,"claim_rejected":false,"review_response":false}'::jsonb)
  )
  on conflict (id) do update set email_notification_preferences = excluded.email_notification_preferences;
  return new;
end;
$function$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

alter table public.member_notifications drop constraint if exists member_notifications_notification_type_check;
alter table public.member_notifications add constraint member_notifications_notification_type_check
check (notification_type in (
  'review_approved','review_rejected','review_removed','review_received',
  'amendment_approved','amendment_declined','claim_approved','claim_rejected','review_response'
));

create or replace function public.notify_review_response_status_change()
returns trigger language plpgsql security definer set search_path = public
as $function$
declare v_reviewer uuid; v_slug text;
begin
  if new.status = 'approved' and old.status is distinct from new.status then
    select r.author_id,p.public_slug into v_reviewer,v_slug
      from public.reviews r join public.reviewed_people p on p.id=r.person_id
      where r.id=new.review_id;
    if v_reviewer is not null and v_reviewer <> new.author_id then
      insert into public.member_notifications(user_id,notification_type,title,message,href)
      values(v_reviewer,'review_response','A profile owner has responded',
        'The owner of a profile has published a response to a review you submitted.',
        '/profile/'||coalesce(v_slug,'')||'#review-'||new.review_id::text);
    end if;
  end if;
  return new;
end;
$function$;
drop trigger if exists member_notification_review_response on public.review_responses;
create trigger member_notification_review_response after update of status on public.review_responses
for each row execute function public.notify_review_response_status_change();
revoke all on function public.notify_review_response_status_change() from public, anon, authenticated;

drop policy if exists "Members can submit responses pending moderation" on public.review_responses;
drop policy if exists "Claimed profile owners can submit responses pending moderation" on public.review_responses;
create policy "Claimed profile owners can submit responses pending moderation"
on public.review_responses for insert to authenticated
with check (
  author_id = (select auth.uid()) and status = 'pending'
  and exists (
    select 1 from public.reviews r join public.reviewed_people p on p.id=r.person_id
    where r.id=review_id and p.claimed_by=(select auth.uid())
      and r.status='approved' and p.publication_status='approved'
  )
);
create unique index if not exists review_responses_one_per_review_idx on public.review_responses(review_id);
