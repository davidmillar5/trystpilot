-- Persist incomplete review submissions so members can retrieve them from their dashboard.
create table if not exists public.review_drafts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null unique references auth.users(id) on delete cascade,
  person_first_name text not null,
  person_town text,
  person_mobile text not null,
  person_gender text,
  category text not null default 'Dating',
  rating integer not null default 5,
  headline text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.review_drafts enable row level security;
drop policy if exists "Members can read their own review drafts" on public.review_drafts;
create policy "Members can read their own review drafts"
  on public.review_drafts for select to authenticated using (author_id = auth.uid());
drop policy if exists "Members can create their own review drafts" on public.review_drafts;
create policy "Members can create their own review drafts"
  on public.review_drafts for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "Members can update their own review drafts" on public.review_drafts;
create policy "Members can update their own review drafts"
  on public.review_drafts for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
drop policy if exists "Members can delete their own review drafts" on public.review_drafts;
create policy "Members can delete their own review drafts"
  on public.review_drafts for delete to authenticated using (author_id = auth.uid());

grant select, insert, update, delete on public.review_drafts to authenticated;
revoke all on public.review_drafts from anon, public;
