-- Trystpilot reviews are always attributable to a registered member account.
-- Restore public reviewer details from the authenticated author record for legacy reviews.
update public.reviews r
set reviewer_display_name = mp.display_name,
    reviewer_profile_slug = mp.public_slug,
    reviewer_is_anonymous = false
from public.member_profiles mp
where mp.id = r.author_id
  and (
    r.reviewer_is_anonymous is distinct from false
    or r.reviewer_display_name is null
    or r.reviewer_profile_slug is null
  );

-- Prevent future submissions from marking an account-authored review anonymous.
alter table public.reviews
  drop constraint if exists reviews_no_anonymous_reviewers;
alter table public.reviews
  add constraint reviews_no_anonymous_reviewers
  check (reviewer_is_anonymous is false);

notify pgrst, 'reload schema';
