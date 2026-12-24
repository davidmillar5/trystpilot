-- Re-apply Trystpilot's moderation checks when a member's published review is corrected.
-- A correction that drops to 3 stars or below, or contains flagged content,
-- returns to the pending queue instead of remaining publicly approved.

create or replace function public.admin_apply_review_amendment(
  p_amendment_id uuid,
  p_decision text,
  p_staff_notes text default null
) returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_user uuid := auth.uid();
  v_role text;
  v_amendment public.review_amendment_requests%rowtype;
  v_review public.reviews%rowtype;
  v_text text;
  v_flags text[] := array[]::text[];
  v_auto_approve boolean := false;
begin
  if v_user is null then raise exception 'Please sign in.'; end if;
  select role into v_role from public.admin_roles where user_id = v_user;
  if v_role is null or v_role not in ('admin','manager','moderator') then
    raise exception 'Not authorised to moderate review amendments.';
  end if;
  if p_decision not in ('approved','declined','investigating') then
    raise exception 'Invalid amendment decision.';
  end if;
  if p_staff_notes is not null and char_length(p_staff_notes) > 3000 then
    raise exception 'Staff notes are too long.';
  end if;

  select * into v_amendment
  from public.review_amendment_requests
  where id = p_amendment_id
  for update;
  if not found or v_amendment.status not in ('open','investigating') then
    raise exception 'This amendment request has already been handled or does not exist.';
  end if;

  if p_decision = 'approved' then
    select * into v_review from public.reviews
    where id = v_amendment.review_id for update;
    if not found or v_review.status <> 'approved' then
      raise exception 'The original review is no longer published.';
    end if;

    if v_amendment.request_type = 'removal' then
      if v_role <> 'admin' then raise exception 'Only an administrator can remove a published review.'; end if;
      update public.reviews set status='removed', moderated_at=now(), moderated_by=v_user
      where id=v_review.id;
    elsif v_amendment.request_type = 'correction' then
      if v_amendment.proposed_category not in ('Dating','Relationships','Casual & Hookups')
        or v_amendment.proposed_rating not between 1 and 5
        or v_amendment.proposed_headline is null
        or char_length(trim(v_amendment.proposed_headline)) not between 5 and 120
        or v_amendment.proposed_body is null
        or char_length(trim(v_amendment.proposed_body)) not between 20 and 3000 then
        raise exception 'The proposed correction does not meet review requirements.';
      end if;

      v_text := trim(v_amendment.proposed_headline) || ' ' || trim(v_amendment.proposed_body);
      if v_text ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' then
        v_flags := array_append(v_flags, 'Email address detected');
      end if;
      if v_text ~* '(https?://|www\.|instagram\.com|facebook\.com|tiktok\.com|snapchat\.com)' then
        v_flags := array_append(v_flags, 'Website or social profile detected');
      end if;
      if v_text ~ '(^|[^0-9])[+]?[0-9][0-9 ()-]{8,}[0-9]([^0-9]|$)' then
        v_flags := array_append(v_flags, 'Possible phone number detected');
      end if;
      if v_text ~* '\m(address|postcode|post code|lives at|works at|workplace|street address)\M' then
        v_flags := array_append(v_flags, 'Possible address or workplace information detected');
      end if;
      if v_text ~* '(^|[^[:alnum:]_])@[[:alnum:]_.]{2,}' then
        v_flags := array_append(v_flags, 'Possible social-media username detected');
      end if;
      if v_text ~* '\m(fuck|fucking|fucked|shit|shitty|bullshit|bitch|bastard|cunt|wanker|prick|dickhead|motherfucker|twat|slut|whore)\M' then
        v_flags := array_append(v_flags, 'Potentially abusive or profane language detected');
      end if;
      v_auto_approve := v_amendment.proposed_rating >= 4 and cardinality(v_flags)=0;

      update public.reviews set
        category=v_amendment.proposed_category,
        rating=v_amendment.proposed_rating,
        headline=trim(v_amendment.proposed_headline),
        body=trim(v_amendment.proposed_body),
        status=case when v_auto_approve then 'approved' else 'pending' end,
        moderation_note=case
          when v_auto_approve then null
          when cardinality(v_flags)>0 then array_to_string(v_flags,'; ')
          else 'Edited review rated 3 stars or below — manual re-verification required'
        end,
        moderated_at=case when v_auto_approve then now() else null end,
        moderated_by=case when v_auto_approve then v_user else null end
      where id=v_review.id;
    else
      raise exception 'Unknown amendment request type.';
    end if;
  end if;

  update public.review_amendment_requests set
    status=p_decision,
    staff_notes=nullif(trim(coalesce(p_staff_notes,'')),''),
    handled_by=case when p_decision='investigating' then null else v_user end,
    handled_at=case when p_decision='investigating' then null else now() end,
    updated_at=now()
  where id=p_amendment_id;
end;
$$;

revoke all on function public.admin_apply_review_amendment(uuid,text,text) from public, anon;
grant execute on function public.admin_apply_review_amendment(uuid,text,text) to authenticated;

-- Let members correct their own rejected submissions and send them back for
-- fresh manual review. Pending edits remain pending; no edit bypasses moderation.
create or replace function public.member_update_own_pending_review(
  p_review_id uuid,
  p_category text,
  p_rating integer,
  p_headline text,
  p_body text
) returns void
language plpgsql
security definer
set search_path = public
as $member$
begin
  if auth.uid() is null then raise exception 'Please sign in to edit your review.'; end if;
  if p_category not in ('Dating','Relationships','Casual & Hookups') then raise exception 'Choose a valid experience category.'; end if;
  if p_rating not between 1 and 5 then raise exception 'Choose a rating from 1 to 5.'; end if;
  if p_headline is null or char_length(trim(p_headline)) not between 5 and 120 then raise exception 'Your headline must be 5–120 characters.'; end if;
  if p_body is null or char_length(trim(p_body)) not between 20 and 3000 then raise exception 'Your review must be 20–3,000 characters.'; end if;

  update public.reviews
  set category=p_category,
      rating=p_rating,
      headline=trim(p_headline),
      body=trim(p_body),
      status='pending',
      moderation_note=case when status='rejected'
        then 'Member edited a previously rejected review — fresh manual moderation required'
        else moderation_note end,
      moderated_at=null,
      moderated_by=null
  where id=p_review_id and author_id=auth.uid() and status in ('pending','rejected');

  if not found then
    raise exception 'Only your own pending or rejected reviews can be edited here. Published reviews must use the correction request process.';
  end if;
end;
$member$;
revoke all on function public.member_update_own_pending_review(uuid,text,integer,text,text) from public, anon;
grant execute on function public.member_update_own_pending_review(uuid,text,integer,text,text) to authenticated;

notify pgrst, 'reload schema';
