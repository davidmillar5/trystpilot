-- Profile view analytics. Store only the profile owner and timestamp; no visitor
-- identifiers, IP addresses, or personal data are collected.
create table if not exists public.member_profile_views (
  id bigint generated always as identity primary key,
  member_id uuid not null references auth.users(id) on delete cascade,
  viewed_at timestamptz not null default now()
);

create index if not exists member_profile_views_member_viewed_idx
  on public.member_profile_views(member_id, viewed_at desc);

alter table public.member_profile_views enable row level security;
revoke all on public.member_profile_views from anon, authenticated;

create or replace function public.record_public_profile_view(p_slug text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
begin
  if p_slug is null or length(trim(p_slug)) = 0 then return; end if;

  select coalesce(rp.member_match_id, rp.claimed_by, mp.id)
    into v_owner_id
    from public.reviewed_people rp
    left join public.member_profiles mp on mp.id = coalesce(rp.member_match_id, rp.claimed_by)
    where rp.public_slug = p_slug
      and rp.publication_status = 'approved'
    limit 1;

  if v_owner_id is null then
    select id into v_owner_id
      from public.member_profiles
      where public_slug = p_slug
      limit 1;
  end if;

  if v_owner_id is null or v_owner_id = auth.uid() then return; end if;

  insert into public.member_profile_views(member_id) values (v_owner_id);
end;
$$;

create or replace function public.get_my_profile_views(
  p_start_date date,
  p_end_date date
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count bigint;
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'Please choose a valid date range.';
  end if;
  if p_end_date - p_start_date > 3660 then
    raise exception 'Please choose a date range of 10 years or less.';
  end if;

  select count(*) into v_count
    from public.member_profile_views
    where member_id = auth.uid()
      and viewed_at >= p_start_date::timestamptz
      and viewed_at < (p_end_date + 1)::timestamptz;

  return coalesce(v_count, 0);
end;
$$;

revoke all on function public.record_public_profile_view(text) from public;
revoke all on function public.get_my_profile_views(date,date) from public, anon;
grant execute on function public.record_public_profile_view(text) to anon, authenticated;
grant execute on function public.get_my_profile_views(date,date) to authenticated;

notify pgrst, 'reload schema';
