-- Prevent a member account from reusing a mobile number attached to a profile
-- that has already been claimed by a different account. Enforced at the database
-- boundary so every profile-creation RPC is covered.
create or replace function public.prevent_claimed_profile_mobile_reuse()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_mobile text := public.normalise_mobile(new.mobile_number);
  v_user uuid := auth.uid();
begin
  if exists (
    select 1
    from public.reviewed_person_private rpp
    join public.reviewed_people rp on rp.id = rpp.person_id
    where public.normalise_mobile(rpp.mobile_number) = v_mobile
      and rp.claimed_by is not null
      and rp.claimed_by is distinct from v_user
      and rp.claim_status = 'claimed'
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'CLAIMED_PROFILE_CONTACT_REQUIRED: This mobile number is already associated with a claimed profile. Please contact Trystpilot so we can review your request.';
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_claimed_profile_mobile_reuse() from public;

drop trigger if exists prevent_claimed_profile_mobile_reuse on public.member_profile_private;
create trigger prevent_claimed_profile_mobile_reuse
before insert or update of mobile_number
on public.member_profile_private
for each row
execute function public.prevent_claimed_profile_mobile_reuse();
