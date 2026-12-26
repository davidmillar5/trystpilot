"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

type Profile = {
  id: string;
  public_first_name: string;
  town: string;
  public_slug: string;
  display_age: number | null;
  biography: string | null;
  interests: string[] | null;
  avatar_path: string | null;
  social_links: Record<string, string> | null;
  dating_links: Record<string, string> | null;
  claim_status: string;
  claimed_by: string | null;
};
type Member = { display_name: string; biography: string; avatar_path: string | null; contribution_count: number; contributor_badge: string | null; interests: string[] | null; social_links: Record<string, string> | null; dating_links: Record<string, string> | null; age: number | null; hide_age: boolean; town: string; email_verified: boolean };
type Contribution = { id: string; category: string; rating: number; headline: string; body: string; created_at: string; reviewed_person_first_name: string | null; reviewed_person_town: string | null; reviewed_person_slug: string | null };
type Review = {
  id: string;
  category: string;
  rating: number;
  headline: string;
  body: string;
  created_at: string;
  reviewer_display_name: string | null;
  reviewer_profile_slug: string | null;
};
type GalleryPhoto = { id: string; storage_path: string; created_at: string; source_bucket: string };

function StarRating({ score }: { score: number }) { return <span className="rating-stars" role="img" aria-label={`${score} out of 5 stars`}>{[1,2,3,4,5].map((star) => <span className={star <= Math.round(score) ? "filled" : "empty"} key={star}>{star <= Math.round(score) ? "★" : "☆"}</span>)}</span>; }

export default function PublicProfilePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewCategoryFilter, setReviewCategoryFilter] = useState("All");
  const [reviewSort, setReviewSort] = useState<"newest"|"oldest"|"highest"|"lowest">("newest");
  const [member, setMember] = useState<Member | null>(null);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [gallery, setGallery] = useState<GalleryPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showReview, setShowReview] = useState(false);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [category, setCategory] = useState("Dating");
  const [rating, setRating] = useState("5");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [showAvatarLightbox, setShowAvatarLightbox] = useState(false);
  const [showSocialGate, setShowSocialGate] = useState(false);
  const [showUnverifiedInfo, setShowUnverifiedInfo] = useState(false);
  const [currentUser, setCurrentUser] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [responses, setResponses] = useState<Record<string, {body:string;created_at:string}>>({});
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string,{count:number;voted:boolean}>>({});
  const [helpfulBusy, setHelpfulBusy] = useState<string|null>(null);
  const [responseDrafts, setResponseDrafts] = useState<Record<string,string>>({});
  const [responseMessage, setResponseMessage] = useState<Record<string,string>>({});
  const [responseBusy, setResponseBusy] = useState<string | null>(null);
  const [socialPresence, setSocialPresence] = useState<Record<string, boolean>>({});
  const [datingPresence, setDatingPresence] = useState<Record<string, boolean>>({});
  const [datingLinks, setDatingLinks] = useState<Record<string, string>>({});
  const [reportReason, setReportReason] = useState("False or misleading information");
  const [reportDetails, setReportDetails] = useState("");
  const [reportMessage, setReportMessage] = useState("");
  const [reportBusy, setReportBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      let viewingOwnProfile = false;
      if (active) { setCurrentUser(!!user); setCurrentUserId(user?.id || null); }
      if (user) {
        const { data: ownMemberProfile } = await supabase.from("member_profiles").select("public_slug").eq("id", user.id).maybeSingle();
        if (ownMemberProfile?.public_slug) {
          const { data: ownCanonicalSlug } = await supabase.rpc("get_member_canonical_profile_slug", { p_member_slug: ownMemberProfile.public_slug });
          viewingOwnProfile = (ownCanonicalSlug || ownMemberProfile.public_slug) === slug;
        }
      }
      const { data: person, error: personError } = await supabase
        .from("reviewed_people")
        .select("id,public_first_name,town,public_slug,display_age,biography,interests,avatar_path,claim_status,claimed_by")
        .eq("public_slug", slug)
        .eq("publication_status", "approved")
        .maybeSingle();
      if (personError) {
        if (active) { setError("We couldn't load this profile."); setLoading(false); }
        return;
      }
      let memberData: Member | null = null;
      const linkedPerson = person as (typeof person & { social_links?: Record<string, string> | null }) | null;
      const { data: presence } = await supabase.rpc("get_profile_social_link_presence", { p_slug: slug }); if (active && presence) setSocialPresence(presence as Record<string, boolean>);
      const { data: datingPresenceData } = await supabase.rpc("get_profile_dating_link_presence", { p_slug: slug }); if (active && datingPresenceData) setDatingPresence(datingPresenceData as Record<string, boolean>);
      if (user) { const { data: links } = await supabase.rpc("get_member_public_dating_links", { p_slug: slug }); if (active && links) setDatingLinks(links as Record<string, string>); }
      if (linkedPerson && user) { const { data: protectedLinks } = await supabase.rpc("get_reviewed_person_social_links", { p_slug: slug }); if (protectedLinks) linkedPerson.social_links = protectedLinks; }
      if (!linkedPerson) {
        const { data: memberResult, error: memberError } = await supabase.rpc("get_member_public_profile", { p_slug: slug });
        const found = Array.isArray(memberResult) ? memberResult[0] : memberResult;
        if (memberError || !found) {
          if (active) { setError("We couldn't find an approved profile with that link."); setLoading(false); }
          return;
        }
        memberData = found as Member;
        const { data: canonicalSlug } = await supabase.rpc("get_member_canonical_profile_slug", { p_member_slug: slug });
        if (canonicalSlug && canonicalSlug !== slug) {
          router.replace("/profile/" + canonicalSlug);
          return;
        }
      } else if (linkedPerson) {
        const { data: memberResult } = await supabase.rpc("get_member_public_profile_for_person", { p_person_id: linkedPerson.id });
        const found = Array.isArray(memberResult) ? memberResult[0] : memberResult;
        if (found) memberData = found as Member;
      }
      const publishedRequest = linkedPerson
        ? supabase.rpc("get_public_feedback_for_person", { p_person_id: linkedPerson.id })
        : Promise.resolve({ data: [], error: null });
      const authoredRequest = memberData
        ? linkedPerson
          ? supabase.rpc("get_member_contributions_for_person", { p_person_id: linkedPerson.id })
          : supabase.rpc("get_member_contributions_by_slug", { p_member_slug: slug })
        : Promise.resolve({ data: [], error: null });
      const claimedGalleryRequest = linkedPerson
        ? supabase.from("reviewed_person_gallery").select("id,storage_path,created_at").eq("person_id", linkedPerson.id).eq("moderation_status", "approved").order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null });
      const memberGalleryRequest = memberData
        ? linkedPerson
          ? supabase.rpc("get_member_profile_gallery_for_person", { p_person_id: linkedPerson.id })
          : supabase.rpc("get_member_profile_gallery_by_slug", { p_slug: slug })
        : Promise.resolve({ data: [], error: null });
      const [{ data: published, error: reviewError }, { data: authored, error: authoredError }, { data: claimedGallery, error: claimedGalleryError }, { data: memberGallery, error: memberGalleryError }] = await Promise.all([publishedRequest, authoredRequest, claimedGalleryRequest, memberGalleryRequest]);
      if (!active) return;
      if (linkedPerson || memberData) void supabase.rpc("record_public_profile_view", { p_slug: slug });
      setIsOwnProfile(viewingOwnProfile);
      setProfile(linkedPerson as Profile | null);
      setMember(memberData);
      setReviews((published || []) as Review[]);
      const publishedReviews = (published || []) as Review[];
      if (publishedReviews.length) {
        const { data: voteRows } = await supabase.rpc("get_review_helpful_counts", { p_review_ids: publishedReviews.map(item => item.id) });
        const voteMap: Record<string,{count:number;voted:boolean}> = {};
        (voteRows || []).forEach((item:any) => { voteMap[item.review_id] = { count:Number(item.helpful_count||0), voted:!!item.viewer_voted }; });
        if (active) setHelpfulVotes(voteMap);
        const { data: responseRows } = await supabase.from("review_responses")
          .select("review_id,body,created_at")
          .in("review_id", publishedReviews.map(item => item.id))
          .eq("status", "approved")
          .order("created_at", { ascending: true });
        const responseMap: Record<string,{body:string;created_at:string}> = {};
        (responseRows || []).forEach((item:any) => { responseMap[item.review_id] = { body:item.body, created_at:item.created_at }; });
        if (active) setResponses(responseMap);
      } else { setResponses({}); setHelpfulVotes({}); }
      setContributions((authored || []) as unknown as Contribution[]);
      setGallery([
        ...((claimedGallery || []).map((item: any) => ({ ...item, source_bucket: "claimed-profile-photos" }))),
        ...((memberGallery || []).map((item: any) => ({ ...item, source_bucket: "member-profile-gallery" })))
      ] as GalleryPhoto[]);
      if (reviewError || authoredError || claimedGalleryError || memberGalleryError) setError("The profile loaded, but some profile content could not be retrieved.");
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [slug, router]);

  useEffect(() => {
    const requestedReportId = new URLSearchParams(window.location.search).get("report");
    if (requestedReportId && reviews.some(review => review.id === requestedReportId)) setReportingReviewId(requestedReportId);
  }, [reviews]);

  const averageValue = useMemo(() => reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : null, [reviews]);
  const filteredReviews = useMemo(() => reviews.filter(item => reviewCategoryFilter === "All" || item.category === reviewCategoryFilter).slice().sort((a,b) => reviewSort === "oldest" ? new Date(a.created_at).getTime()-new Date(b.created_at).getTime() : reviewSort === "highest" ? b.rating-a.rating : reviewSort === "lowest" ? a.rating-b.rating : new Date(b.created_at).getTime()-new Date(a.created_at).getTime()), [reviews,reviewCategoryFilter,reviewSort]);
  const average = averageValue === null ? "—" : averageValue.toFixed(1);
  const flagTone = (score: number) => score >= 3.6 ? "green" : score >= 3 ? "amber" : "red";
  const flagLabel = (score: number) => score >= 3.6 ? "Green flag: positive rating" : score >= 3 ? "Amber flag: mixed rating" : "Red flag: low rating";
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  const photoUrl = member?.avatar_path
    ? createClient().storage.from("member-avatars").getPublicUrl(member.avatar_path).data.publicUrl
    : profile?.avatar_path
      ? createClient().storage.from("claimed-profile-photos").getPublicUrl(profile.avatar_path).data.publicUrl
      : null;
  const publicName = member?.display_name || profile?.public_first_name || "Trystpilot member";
  const socialLinks: Record<string, string> = member?.social_links || profile?.social_links || {};
  const publicInterests = member?.interests || profile?.interests || [];
  const socialPlatforms = ["Instagram", "Facebook", "TikTok", "Snapchat", "X"];
  const datingPlatforms = ["Tinder", "Bumble", "Hinge", "Grindr", "HER", "Feeld", "Other"];


  async function toggleHelpful(reviewId:string) {
    if (!currentUserId) { router.push("/account/login?next="+encodeURIComponent("/profile/"+slug)); return; }
    const current = helpfulVotes[reviewId] || {count:0,voted:false};
    setHelpfulBusy(reviewId);
    const supabase = createClient();
    const result = current.voted
      ? await supabase.from("review_helpful_votes").delete().eq("review_id",reviewId).eq("voter_id",currentUserId)
      : await supabase.from("review_helpful_votes").insert({review_id:reviewId,voter_id:currentUserId});
    if (result.error) setReportMessage("We couldn't save your helpful vote. Please try again.");
    else setHelpfulVotes(old=>({...old,[reviewId]:{count:Math.max(0,current.count+(current.voted?-1:1)),voted:!current.voted}}));
    setHelpfulBusy(null);
  }

  async function submitOwnerResponse(reviewId: string) {
    const text = (responseDrafts[reviewId] || "").trim();
    if (text.length < 10 || text.length > 2000 || !currentUserId) return;
    setResponseBusy(reviewId);
    setResponseMessage(current => ({...current,[reviewId]:""}));
    const supabase = createClient();
    const { error } = await supabase.from("review_responses").insert({
      review_id: reviewId, author_id: currentUserId, body: text, status: "pending"
    });
    if (error) setResponseMessage(current => ({...current,[reviewId]:error.message}));
    else {
      setResponseDrafts(current => ({...current,[reviewId]:""}));
      setResponseMessage(current => ({...current,[reviewId]:"Your response has been submitted for moderation. It will appear publicly once approved."}));
    }
    setResponseBusy(null);
  }

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: publicName + " | Trystpilot", text: "View this Trystpilot profile", url: shareUrl });
      else { await navigator.clipboard.writeText(shareUrl); }
    } catch { /* The visitor may dismiss the share sheet. */ }
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reportingReviewId || !profile) return;
    setReportBusy(true); setReportMessage("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setReportMessage("Please sign in to report feedback. You can create a free account if you do not already have one."); return; }
      const { error: reportError } = await supabase.from("reports").insert({ reporter_id: user.id, review_id: reportingReviewId, person_id: profile.id, reason: reportReason, details: reportDetails.trim() || null });
      if (reportError) throw reportError;
      setReportMessage("Thank you. Your report has been sent to the moderation team. The feedback will remain visible unless a moderator decides action is needed.");
      setReportDetails("");
    } catch (err) { setReportMessage(err instanceof Error ? err.message : "We couldn’t submit your report. Please try again."); }
    finally { setReportBusy(false); }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isOwnProfile) { setMessage("You cannot leave feedback on your own profile."); return; }
    setBusy(true); setMessage("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setMessage("You need a member account to leave feedback. Please create an account or sign in; your feedback draft is still here."); return; }
      const { data: member } = await supabase.from("member_profiles").select("profile_completed_at").eq("id", user.id).maybeSingle();
      if (!member?.profile_completed_at) { setMessage("Please complete your member profile before leaving feedback. Your review draft is still here."); return; }
      const reviewArgs = {
        p_category: category,
        p_rating: Number(rating),
        p_headline: headline,
        p_body: body
      };
      const { error: submitError } = profile
        ? await supabase.rpc("submit_review_for_profile", { p_person_id: profile.id, ...reviewArgs })
        : await supabase.rpc("submit_review_for_member_slug", { p_member_slug: slug, ...reviewArgs });
      if (submitError) throw submitError;
      setMessage("Thank you. Your feedback has been submitted privately for moderation and will only appear if approved.");
      setHeadline(""); setBody("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "We couldn't submit your feedback. Please try again.");
    } finally { setBusy(false); }
  }

  if (loading) return <main className="profile-page"><div className="profile-page-main">Loading profile…</div></main>;
  if (error && !profile && !member) return <main className="profile-page"><div className="profile-page-main"><h1>Profile unavailable</h1><p>{error}</p><a className="primary-btn" href="/">Back to Trystpilot</a></div></main>;
  if (!profile && !member) return null;

  return (
    <main className="profile-page">
      <header className="topbar">
        <a className="brand" href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" className="brand-logo" /></a>
        <nav><a href="/#reviews">Explore</a><a href="/#standards">Our standards</a></nav>
        <a className="nav-cta" href="/">Back to home ↗</a>
      </header>
      <div className="profile-page-main">
        <div className="eyebrow dark"><span className="eyebrow-line" /> COMMUNITY PROFILE</div>
        <section className="profile-page-heading">
          <div className="profile-feature-top">
            <button type="button" className={"profile-avatar" + (photoUrl ? " profile-avatar-clickable" : "")} onClick={() => photoUrl && setShowAvatarLightbox(true)} aria-label={photoUrl ? "Enlarge profile picture" : "Profile initial"}>{photoUrl ? <img src={photoUrl} alt={publicName + "'s profile"} /> : publicName.slice(0, 1)}</button>
            <div className="profile-feature-name"><h1>{publicName}{member ? (member.age !== null ? ", " + member.age : "") : (profile?.display_age ? ", " + profile.display_age : "")}</h1><span>{member?.town || profile?.town || "Trystpilot member"}</span></div>
            {profile?.claim_status === "claimed" ? <span className="profile-verification-badge profile-verification-badge--verified" title="This profile has been claimed by its owner">✓ Verified profile</span> : profile ? <div className="profile-verification-wrap"><span className="profile-verification-badge profile-verification-badge--unverified">Unverified</span><button type="button" className="profile-verification-info" aria-label="Why is this profile unverified?" aria-expanded={showUnverifiedInfo} onClick={() => setShowUnverifiedInfo(value => !value)}>i</button>{showUnverifiedInfo && <div className="profile-verification-popover" role="status">This profile was automatically generated from information supplied in a community feedback. The person has not yet claimed it or confirmed that it belongs to them. Information in feedback and any phone-number matches are not independently verified.</div>}</div> : null}
            {member?.email_verified && <span className="claimed-pill" title="Email address confirmed; identity has not been independently verified">✓ Verified Account</span>}{member?.contributor_badge && <span className="claimed-pill">✦ {member.contributor_badge}</span>}
            {isOwnProfile && <Link href="/account/profile" className="profile-edit-shortcut">✎ Edit profile</Link>}
          </div>
          {member && <p className="portal-note">{member.contribution_count} approved feedback entries shared{member.contributor_badge ? " · " + member.contributor_badge : " · New contributor"}</p>}
          <div className="profile-page-stats">
            <div><strong>{average}{average !== "—" ? "/5 " : ""}{averageValue !== null && <><StarRating score={averageValue} /><span className={`rating-flag ${flagTone(averageValue)}`} role="img" aria-label={flagLabel(averageValue)} title={flagLabel(averageValue)}>⚑︎</span></>}</strong><span>Average rating</span></div>
            <div><strong>{reviews.length}</strong><span>Approved feedback</span></div>
            <div><strong>{new Set(reviews.map(item => item.category)).size}</strong><span>Categories</span></div>
          </div>
          <div className="profile-page-actions">
            {(profile || member) && !isOwnProfile && <button className="primary-btn" onClick={() => { setShowReview(true); setMessage(""); }}>Share feedback ↗</button>}
            <button className="text-btn" onClick={share}>Share profile ↗</button>
            <button className="text-btn" onClick={async () => { try { await navigator.clipboard.writeText(shareUrl); setCopied(true); window.setTimeout(() => setCopied(false), 2500); } catch { setCopied(false); } }}>{copied ? "Profile link copied ✓" : "Copy profile link"}</button>
          </div>
        </section>

        <section className="profile-detail-grid" aria-label="Profile details">
          <article className="profile-detail-card profile-about-card">
            <div className="profile-detail-kicker">GET TO KNOW ME</div>
            <h2>About me</h2>
            <p>{member?.biography || profile?.biography || "This member hasn’t added a bio yet."}</p>
          </article>
          <article className="profile-detail-card">
            <div className="profile-detail-kicker">A LITTLE MORE</div>
            <h2>Interests &amp; hobbies</h2>
            <p>{publicInterests.length ? publicInterests.join(" · ") : "No interests or hobbies added yet."}</p>
          </article>
          <article className="profile-detail-card profile-social-card">
            <div className="profile-detail-kicker">FIND ME ELSEWHERE</div>
            <h2>Social links</h2>
            <div className="profile-social-grid">
              {socialPlatforms.map(platform => {
                const url = socialLinks[platform];
                return <div className="profile-social-tile" key={platform}>
                  <span>{platform}</span>
                  {typeof url === "string" && /^https:\/\//i.test(url)
                    ? <button type="button" className="text-btn" onClick={() => { if (currentUser) window.open(url, "_blank", "noopener,noreferrer"); else setShowSocialGate(true); }}>Visit <span aria-label="Link available">✓</span> ↗</button>
                    : <small>Not added yet</small>}
                </div>;
              })}
            </div>
          </article>
          {Object.values(datingPresence).some(Boolean) && <article className="profile-detail-card profile-social-card profile-dating-card">
            <div className="profile-detail-kicker">DATING &amp; CONNECTIONS</div>
            <h2>Dating profiles</h2>
            <p>Separate links to this member's dating-app profiles.</p>
            <div className="profile-social-grid">
              {datingPlatforms.filter(platform => datingPresence[platform]).map(platform => {
                const url = datingLinks[platform];
                return <div className="profile-social-tile" key={platform}>
                  <span>{platform}</span>
                  {currentUser && url ? <button type="button" className="text-btn" onClick={() => window.open(url, "_blank", "noopener,noreferrer")}>Visit ↗</button> : <button type="button" className="text-btn" onClick={() => setShowSocialGate(true)}>Sign in to view ↗</button>}
                </div>;
              })}
            </div>
          </article>}
        </section>

        <section className="profile-gallery-section">
          <div className="profile-gallery-heading">
            <div><div className="profile-detail-kicker">A FEW MOMENTS</div><h2>Photo gallery</h2></div>
            <span>{gallery.length} {gallery.length === 1 ? "photo" : "photos"}</span>
          </div>
          {gallery.length ? <div className="profile-gallery-grid">
            {gallery.map(photo => {
              const imageUrl = createClient().storage.from(photo.source_bucket).getPublicUrl(photo.storage_path).data.publicUrl;
              return <a href={imageUrl} target="_blank" rel="noreferrer" key={photo.id}><img src={imageUrl} alt={publicName + " gallery photo"} loading="lazy" /></a>;
            })}
          </div> : <div className="profile-gallery-empty"><span aria-hidden="true">＋</span><p>No photos added to the gallery yet.</p></div>}
        </section>

        <section className="profile-review-list">
          <h2>Feedback received</h2>
          <div className="profile-review-filters"><label>Category <select value={reviewCategoryFilter} onChange={event=>setReviewCategoryFilter(event.target.value)}><option>All</option>{Array.from(new Set(reviews.map(item=>item.category))).sort().map(value=><option key={value}>{value}</option>)}</select></label><label>Sort by <select value={reviewSort} onChange={event=>setReviewSort(event.target.value as typeof reviewSort)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest rated</option><option value="lowest">Lowest rated</option></select></label></div>
          {filteredReviews.length ? filteredReviews.map(review => (
            <article className="profile-review-item" id={`review-${review.id}`} key={review.id}>
              <div className="review-subject">Feedback about <strong>{profile?.public_first_name || publicName}</strong></div>
              <div className="review-item-top"><span>{review.category === "Casual & Hookups" ? "Casual Connections" : review.category}</span><span>{review.rating}/5 <StarRating score={review.rating} /> <span className={`rating-flag ${flagTone(review.rating)}`} role="img" aria-label={flagLabel(review.rating)} title={flagLabel(review.rating)}>⚑︎</span> · {new Date(review.created_at).toLocaleDateString("en-GB")}</span></div>
              <h3>{review.headline}</h3>
              <p>{review.body}</p>
              <div className="review-helpful-vote"><button type="button" className="text-btn" aria-pressed={!!helpfulVotes[review.id]?.voted} disabled={helpfulBusy===review.id} onClick={()=>void toggleHelpful(review.id)}>{helpfulVotes[review.id]?.voted ? "✓ Helpful" : "♡ Helpful"} · {helpfulVotes[review.id]?.count || 0}</button></div>
              <div className="reviewer-byline">Shared by {review.reviewer_profile_slug ? <Link href={"/profile/"+review.reviewer_profile_slug}>{review.reviewer_display_name || "Trystpilot member"}</Link> : <span>{review.reviewer_display_name || "Trystpilot member"}</span>}</div>
              {responses[review.id] && <div className="profile-owner-response-published"><strong>Response from the profile owner</strong><p>{responses[review.id].body}</p><small>{new Date(responses[review.id].created_at).toLocaleDateString("en-GB")}</small></div>}
              {profile?.claimed_by && profile.claimed_by === currentUserId && !responses[review.id] && <div className="profile-owner-response">
                <form onSubmit={event=>{event.preventDefault();void submitOwnerResponse(review.id);}}>
                  <label>Reply to this review<textarea rows={3} minLength={10} maxLength={2000} value={responseDrafts[review.id] || ""} onChange={event=>setResponseDrafts(current=>({...current,[review.id]:event.target.value}))} placeholder="Share your perspective respectfully. Your response will be reviewed before publication." required /></label>
                  {responseMessage[review.id] && <p className="portal-note" role="status">{responseMessage[review.id]}</p>}
                  <button className="text-btn" type="submit" disabled={responseBusy===review.id || (responseDrafts[review.id]||"").trim().length<10}>{responseBusy===review.id?"Submitting…":"Submit response for moderation"}</button>
                </form>
              </div>}
              <button type="button" className="text-btn review-report-link" onClick={() => { setReportingReviewId(review.id); setReportReason("False or misleading information"); setReportDetails(""); setReportMessage(""); }}>Report feedback</button>
            </article>
          )) : <p>{reviews.length ? "No feedback matches these filters." : "No approved feedback is published on this profile yet."}</p>}
        </section>
        {member && <section className="profile-review-list">
          <h2>Feedback shared</h2>
          <p>Approved feedback written by this member. These contributions do not count towards their own average rating.</p>
          {contributions.length ? contributions.map(item => (
            <article className="profile-review-item" key={item.id}>
              <div className="review-item-top"><span>{item.category === "Casual & Hookups" ? "Casual Connections" : item.category}</span><span><StarRating score={item.rating} /> <span className={`rating-flag ${flagTone(item.rating)}`} role="img" aria-label={flagLabel(item.rating)} title={flagLabel(item.rating)}>⚑︎</span> · {new Date(item.created_at).toLocaleDateString("en-GB")}</span></div>
              <h3>{item.headline}</h3><p>{item.body}</p>
              {item.reviewed_person_slug && <small className="review-subject">Feedback about <Link href={"/profile/"+item.reviewed_person_slug} aria-label={`View ${item.reviewed_person_first_name || "this person"}’s Trystpilot profile`}>{item.reviewed_person_first_name || "this person"}{item.reviewed_person_town ? ` · ${item.reviewed_person_town}` : ""} ↗</Link></small>}
            </article>
          )) : <p>No approved contributions yet.</p>}
        </section>}
        <p className="sample-note">Feedback reflects individual experiences and are published only after moderation. Email addresses, phone numbers and dates of birth are not displayed.</p>
      </div>
      {showSocialGate && <div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setShowSocialGate(false);}}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="social-gate-title">
          <button className="modal-close" type="button" onClick={()=>setShowSocialGate(false)} aria-label="Close">×</button>
          <div className="eyebrow dark">MEMBER ACCESS</div><h2 id="social-gate-title">Connect<br/><em>directly.</em></h2>
          <p>Sign in or create a free Trystpilot account to open this member's social link. The link itself is only shown after you sign in.</p>
          <div className="profile-page-actions"><Link className="primary-btn" href={"/account/login?next="+encodeURIComponent("/profile/"+slug)}>Sign in ↗</Link><Link className="text-btn" href="/account/register">Create an account ↗</Link></div>
        </section>
      </div>}
      {showAvatarLightbox && photoUrl && <div className="avatar-lightbox" role="dialog" aria-modal="true" aria-label={publicName + " profile picture"} onClick={() => setShowAvatarLightbox(false)}>
        <button type="button" className="avatar-lightbox-close" aria-label="Close enlarged picture" onClick={() => setShowAvatarLightbox(false)}>×</button>
        <img src={photoUrl} alt={publicName + "'s enlarged profile picture"} onClick={event => event.stopPropagation()} />
      </div>}
      {reportingReviewId && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setReportingReviewId(null); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="report-review-title">
          <button className="modal-close" onClick={() => setReportingReviewId(null)} aria-label="Close">×</button>
          <div className="eyebrow dark">COMMUNITY SAFETY</div><h2 id="report-review-title">Report this<br/><em>feedback.</em></h2>
          <p>Tell our moderation team what concerns you. Reporting does not automatically remove feedback; it will be assessed against our policies.</p>
          <form onSubmit={submitReport}>
            <label>Reason for reporting<select value={reportReason} onChange={e => setReportReason(e.target.value)}><option>False or misleading information</option><option>Harassment, bullying or threats</option><option>Personal or identifying information</option><option>Fake or malicious feedback</option><option>Intimate or highly sensitive information</option><option>Potentially unlawful or defamatory content</option><option>Other community standards concern</option></select></label>
            <label>Additional details (optional)<textarea rows={4} value={reportDetails} onChange={e => setReportDetails(e.target.value)} maxLength={2000} placeholder="Explain what concerns you. Please keep it factual and avoid including unnecessary personal information." /></label>
            {reportMessage && <p className="portal-note" role="status">{reportMessage} {reportMessage.startsWith("Please sign in") && <><Link href="/account/login">Sign in</Link> · <Link href="/account/register">Create an account</Link></>}</p>}
            <button className="primary-btn full" type="submit" disabled={reportBusy}>{reportBusy ? "Sending report…" : "Submit report"} ↗</button>
          </form>
        </section>
      </div>}
      {showReview && !isOwnProfile && (profile || member) && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowReview(false); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
          <button className="modal-close" onClick={() => setShowReview(false)} aria-label="Close">×</button>
          <div className="eyebrow dark">SHARE WITH CARE</div><h2 id="review-title">Leave feedback<br/><em>{profile?.public_first_name || publicName}.</em></h2>
          <p>You must have a Trystpilot member account and complete your member profile before submitting. All submissions are held for moderation.</p>
          <form onSubmit={submitReview}>
            <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option>Dating</option><option>Relationships</option><option>Casual &amp; Hookups</option></select></label>
            <label>Rating<select value={rating} onChange={e => setRating(e.target.value)}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Mixed</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label>
            <label>Headline<input value={headline} onChange={e => setHeadline(e.target.value)} minLength={5} maxLength={120} required /></label>
            <label>Your experience<textarea rows={5} value={body} onChange={e => setBody(e.target.value)} minLength={20} maxLength={3000} required placeholder="Describe only what you personally experienced. Avoid identifying details." /></label>
            <label className="consent"><input type="checkbox" required /> This is my first-hand experience and contains no identifying personal information.</label>
            {message && <p className="portal-note" role="status">{message} <a href="/account/register" target="_blank" rel="noreferrer">Create account</a> · <a href="/account/login" target="_blank" rel="noreferrer">Sign in</a> · <a href="/account" target="_blank" rel="noreferrer">Complete profile</a></p>}
            <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit feedback for moderation"} ↗</button>
          </form>
        </section>
      </div>}
    </main>
  );
}
