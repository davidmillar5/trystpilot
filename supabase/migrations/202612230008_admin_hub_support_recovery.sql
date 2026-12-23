-- Trystpilot central admin hub: support inbox and account recovery intake.
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 100),
  sender_email text not null check (char_length(sender_email) between 5 and 254),
  subject text not null check (char_length(trim(subject)) between 3 and 160),
  message text not null check (char_length(trim(message)) between 10 and 5000),
  status text not null default 'new' check (status in ('new','in_progress','resolved','spam')),
  admin_notes text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists contact_messages_status_created_idx on public.contact_messages(status,created_at desc);
alter table public.contact_messages enable row level security;
drop policy if exists "Public can submit contact messages" on public.contact_messages;
create policy "Public can submit contact messages" on public.contact_messages
  for insert to anon, authenticated with check (
    char_length(trim(sender_name)) between 1 and 100
    and char_length(sender_email) between 5 and 254
    and char_length(trim(subject)) between 3 and 160
    and char_length(trim(message)) between 10 and 5000
    and status = 'new' and admin_notes is null and assigned_to is null
  );
drop policy if exists "Staff can read contact messages" on public.contact_messages;
create policy "Staff can read contact messages" on public.contact_messages
  for select to authenticated using (public.is_staff());
drop policy if exists "Staff can manage contact messages" on public.contact_messages;
create policy "Staff can manage contact messages" on public.contact_messages
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

create table if not exists public.account_recovery_requests (
  id uuid primary key default gen_random_uuid(),
  member_user_id uuid references auth.users(id) on delete set null,
  requester_name text not null check (char_length(trim(requester_name)) between 1 and 100),
  contact_email text not null check (char_length(contact_email) between 5 and 254),
  account_email text,
  requested_email text,
  issue_type text not null check (issue_type in ('changed_email','lost_mobile','changed_mobile','lost_both','other')),
  details text not null check (char_length(trim(details)) between 20 and 3000),
  status text not null default 'new' check (status in ('new','reviewing','awaiting_information','resolved','declined')),
  admin_notes text,
  assigned_to uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists account_recovery_status_created_idx on public.account_recovery_requests(status,created_at desc);
alter table public.account_recovery_requests enable row level security;
drop policy if exists "Public can submit account recovery requests" on public.account_recovery_requests;
create policy "Public can submit account recovery requests" on public.account_recovery_requests
  for insert to anon, authenticated with check (
    char_length(trim(requester_name)) between 1 and 100
    and char_length(contact_email) between 5 and 254
    and char_length(trim(details)) between 20 and 3000
    and ((auth.uid() is null and member_user_id is null) or member_user_id = auth.uid())
    and status = 'new' and admin_notes is null and assigned_to is null
  );
drop policy if exists "Staff can read account recovery requests" on public.account_recovery_requests;
create policy "Staff can read account recovery requests" on public.account_recovery_requests
  for select to authenticated using (public.is_staff());
drop policy if exists "Staff can manage account recovery requests" on public.account_recovery_requests;
create policy "Staff can manage account recovery requests" on public.account_recovery_requests
  for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- Staff can see the basic member directory. Private contact details remain separate.
drop policy if exists "Staff can read member directory" on public.member_profiles;
create policy "Staff can read member directory" on public.member_profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());

notify pgrst, 'reload schema';
