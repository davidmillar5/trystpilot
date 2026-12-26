create policy "Staff can insert email messages"
on public.email_messages
for insert
to authenticated
with check ((select public.is_staff()));
