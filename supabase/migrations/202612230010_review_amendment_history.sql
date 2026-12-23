-- Auditable author requests to correct or remove already-published reviews.
create table if not exists public.review_amendment_requests (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete restrict,
  author_id uuid not null references auth.users(id) on delete restrict,
  request_type text not null check (request_type in ('correction','removal')),
  explanation text not null check (char_length(trim(explanation)) between 10 and 2000),
  proposed_category text,
  proposed_rating integer check (proposed_rating between 1 and 5),
  proposed_headline text,
  proposed_body text,
  original_review jsonb not null,
  status text not null default 'open' check (status in ('open','investigating','approved','declined')),
  staff_notes text,
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint amendment_proposed_category_check check (
    proposed_category is null or proposed_category in ('Dating','Relationships','Casual & Hookups')
  ),
  constraint amendment_proposed_headline_check check (
    proposed_headline is null or char_length(trim(proposed_headline)) between 5 and 120
  ),
  constraint amendment_proposed_body_check check (
    proposed_body is null or char_length(trim(proposed_body)) between 20 and 3000
  )
);
create index if not exists review_amendment_requests_status_created_idx
  on public.review_amendment_requests(status, created_at desc);
create index if not exists review_amendment_requests_review_created_idx
  on public.review_amendment_requests(review_id, created_at desc);
alter table public.review_amendment_requests enable row level security;
drop policy if exists "Authors can request amendments to their published reviews" on public.review_amendment_requests;
create policy "Authors can request amendments to their published reviews"
  on public.review_amendment_requests for insert to authenticated
  with check (
    author_id = auth.uid()
    and status = 'open'
    and handled_by is null
    and handled_at is null
    and staff_notes is null
    and exists (
      select 1 from public.reviews r
      where r.id = review_id and r.author_id = auth.uid() and r.status = 'approved'
    )
  );
drop policy if exists "Authors can read own review amendment requests" on public.review_amendment_requests;
create policy "Authors can read own review amendment requests"
  on public.review_amendment_requests for select to authenticated
  using (author_id = auth.uid());
drop policy if exists "Staff can read review amendment requests" on public.review_amendment_requests;
create policy "Staff can read review amendment requests"
  on public.review_amendment_requests for select to authenticated
  using (public.is_staff());
drop policy if exists "Staff can update review amendment requests" on public.review_amendment_requests;
create policy "Staff can update review amendment requests"
  on public.review_amendment_requests for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- Capture the exact published version at the moment the author asks for a change.
create or replace function public.capture_review_amendment_snapshot()
returns trigger language plpgsql security definer set search_path = public
as $$
declare v_review public.reviews%rowtype;
begin
  select * into v_review from public.reviews
  where id = new.review_id and author_id = new.author_id and status = 'approved';
  if not found then
    raise exception 'Only your own published reviews can have an amendment request.';
  end if;
  new.original_review := jsonb_build_object(
    'category', v_review.category,
    'rating', v_review.rating,
    'headline', v_review.headline,
    'body', v_review.body,
    'created_at', v_review.created_at,
    'published_status', v_review.status
  );
  return new;
end;
$$;
drop trigger if exists review_amendment_snapshot_before_insert on public.review_amendment_requests;
create trigger review_amendment_snapshot_before_insert
  before insert on public.review_amendment_requests
  for each row execute function public.capture_review_amendment_snapshot();

revoke all on function public.capture_review_amendment_snapshot() from public, anon, authenticated;
notify pgrst, 'reload schema';
