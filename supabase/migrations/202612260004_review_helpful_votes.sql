create table if not exists public.review_helpful_votes (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  voter_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint review_helpful_votes_one_per_member unique(review_id,voter_id)
);
alter table public.review_helpful_votes enable row level security;
drop policy if exists "Members can vote helpful on approved reviews" on public.review_helpful_votes;
create policy "Members can vote helpful on approved reviews"
on public.review_helpful_votes for insert to authenticated
with check (voter_id=(select auth.uid()) and exists(select 1 from public.reviews r where r.id=review_id and r.status='approved'));
drop policy if exists "Members can remove their own helpful vote" on public.review_helpful_votes;
create policy "Members can remove their own helpful vote"
on public.review_helpful_votes for delete to authenticated using(voter_id=(select auth.uid()));
revoke all on public.review_helpful_votes from anon, authenticated;
drop policy if exists "Members can view their own helpful votes" on public.review_helpful_votes;
create policy "Members can view their own helpful votes"
on public.review_helpful_votes for select to authenticated using(voter_id=(select auth.uid()));
grant select,insert,delete on public.review_helpful_votes to authenticated;
create or replace function public.get_review_helpful_counts(p_review_ids uuid[])
returns table(review_id uuid, helpful_count bigint, viewer_voted boolean)
language sql stable security definer set search_path=public
as $$
 select r.id,
 (select count(*) from public.review_helpful_votes v where v.review_id=r.id),
 exists(select 1 from public.review_helpful_votes v where v.review_id=r.id and v.voter_id=(select auth.uid()))
 from public.reviews r where r.id=any(coalesce(p_review_ids,'{}'::uuid[])) and r.status='approved';
$$;
revoke all on function public.get_review_helpful_counts(uuid[]) from public,anon;
grant execute on function public.get_review_helpful_counts(uuid[]) to anon,authenticated;