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
  claim_status: string;
  member_match_id?: string | null;
};
type Member = { user_id: string; display_name: string; biography: string; avatar_path: string | null; contribution_count: number; contributor_badge: string | null };
type Contribution = { id: string; category: string; rating: number; headline: string; body: string; created_at: string; reviewed_people?: { public_first_name: string; town: string; public_slug: string } | null };
type Review = {
  id: string;
  category: string;
  rating: number;
  headline: string;
  body: string;
  created_at: string;
  reviewer_display_name: string | null;
  reviewer_is_anonymous: boolean;
  reviewer_profile_slug: string | null;
};

function StarRating({ score }: { score: number }) { return <span className="rating-stars" role="img" aria-label={`${score} out of 5 stars`}>{[1,2,3,4,5].map((star) => <span className={star <= Math.round(score) ? "filled" : "empty"} key={star}>{star <= Math.round(score) ? "★" : "☆"}</span>)}</span>; }

export default function PublicProfilePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [member, setMember] = useState<Member | null>(null);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showReview, setShowReview] = useState(false);
  const [category, setCategory] = useState("Dating");
  const [rating, setRating] = useState("5");
  const [headline, setHeadline] = useState("");
  const [targetMobile, setTargetMobile] = useState("");
  const [body, setBody] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const supabase = createClient();
      const { data: person, error: personError } = await supabase
        .from("reviewed_people")
        .select("id,public_first_name,town,public_slug,display_age,biography,interests,avatar_path,social_links,claim_status,member_match_id")
        .eq("public_slug", slug)
        .eq("publication_status", "approved")
        .maybeSingle();
      if (personError) {
        if (active) { setError("We couldn't load this profile."); setLoading(false); }
        return;
      }
      let memberData: Member | null = null;
      const linkedPerson = person;
      if (!linkedPerson) {
        const { data: memberResult, error: memberError } = await supabase.rpc("get_member_public_profile", { p_slug: slug });
        const found = Array.isArray(memberResult) ? memberResult[0] : memberResult;
        if (memberError || !found) {
          if (active) { setError("We couldn't find an approved profile with that link."); setLoading(false); }
          return;
        }
        memberData = found as Member;
        const { data: canonicalPerson } = await supabase.from("reviewed_people")
          .select("public_slug").eq("member_match_id", memberData.user_id)
          .eq("publication_status", "approved").order("created_at", { ascending: true }).limit(1).maybeSingle();
        if (canonicalPerson?.public_slug && canonicalPerson.public_slug !== slug) {
          router.replace("/profile/" + canonicalPerson.public_slug);
          return;
        }
      } else if (linkedPerson.member_match_id) {
        const { data: memberResult } = await supabase.rpc("get_member_public_profile_by_user", { p_user_id: linkedPerson.member_match_id });
        const found = Array.isArray(memberResult) ? memberResult[0] : memberResult;
        if (found) memberData = found as Member;
      }
      const publishedRequest = linkedPerson
        ? supabase.from("reviews").select("id,category,rating,headline,body,created_at,reviewer_display_name,reviewer_is_anonymous,reviewer_profile_slug").eq("person_id", linkedPerson.id).eq("status", "approved").order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null });
      const authoredRequest = memberData
        ? supabase.from("reviews").select("id,category,rating,headline,body,created_at,reviewed_people(public_first_name,town,public_slug)").eq("author_id", memberData.user_id).eq("status", "approved").order("created_at", { ascending: false })
        : Promise.resolve({ data: [], error: null });
      const [{ data: published, error: reviewError }, { data: authored, error: authoredError }] = await Promise.all([publishedRequest, authoredRequest]);
      if (!active) return;
      setProfile(linkedPerson as Profile | null);
      setMember(memberData);
      setReviews((published || []) as Review[]);
      setContributions((authored || []) as unknown as Contribution[]);
      if (reviewError || authoredError) setError("The profile loaded, but some reviews could not be retrieved.");
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [slug, router]);

  const averageValue = useMemo(() => reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : null, [reviews]);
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

  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: publicName + " | Trystpilot", text: "View this Trystpilot profile", url: shareUrl });
      else { await navigator.clipboard.writeText(shareUrl); setCopied(true); }
    } catch { /* The visitor may dismiss the share sheet. */ }
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setMessage("You need a member account to leave a review. Please create an account or sign in; your review draft is still here."); return; }
      const { data: member } = await supabase.from("member_profiles").select("profile_completed_at").eq("id", user.id).maybeSingle();
      if (!member?.profile_completed_at) { setMessage("Please complete your member profile before leaving a review. Your review draft is still here."); return; }
      if (!profile) throw new Error("Profile not loaded.");
      const { error: submitError } = await supabase.rpc("submit_review_for_profile_with_mobile", {
        p_person_id: profile.id,
        p_category: category,
        p_rating: Number(rating),
        p_headline: headline,
        p_body: body,
        p_target_mobile_number: targetMobile.trim()
      });
      if (submitError) throw submitError;
      setMessage("Thank you. Your review has been submitted privately for moderation and will only appear if approved.");
      setHeadline(""); setBody(""); setTargetMobile("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "We couldn't submit your review. Please try again.");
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
            <div className="profile-avatar">{photoUrl ? <img src={photoUrl} alt={publicName + "'s profile"} /> : publicName.slice(0, 1)}</div>
            <div className="profile-feature-name"><h1>{publicName}{profile?.display_age ? ", " + profile.display_age : ""}</h1><span>{profile?.town || "Trystpilot member"}</span></div>
            {member?.contributor_badge && <span className="claimed-pill">✦ {member.contributor_badge}</span>}
            {!member && profile?.claim_status === "claimed" && <span className="claimed-pill">✓ Claimed profile</span>}
          </div>
          {(profile?.biography || member?.biography) && <p>{profile?.biography || member?.biography}</p>}
          {!!profile?.interests?.length && <p><strong>Interests:</strong> {profile.interests.join(" · ")}</p>}
          {member && <p className="portal-note">{member.contribution_count} approved reviews given{member.contributor_badge ? " · " + member.contributor_badge : " · New contributor"}</p>}
          <div className="profile-page-stats">
            <div><strong>{average}{average !== "—" ? "/5 " : ""}{averageValue !== null && <><StarRating score={averageValue} /><span className={`rating-flag ${flagTone(averageValue)}`} role="img" aria-label={flagLabel(averageValue)} title={flagLabel(averageValue)}>⚑︎</span></>}</strong><span>Average rating</span></div>
            <div><strong>{reviews.length}</strong><span>Approved reviews</span></div>
            <div><strong>{new Set(reviews.map(item => item.category)).size}</strong><span>Categories</span></div>
          </div>
          <div className="profile-page-actions">
            {profile && <button className="primary-btn" onClick={() => { setShowReview(true); setMessage(""); }}>Leave a review ↗</button>}
            <button className="text-btn" onClick={share}>{copied ? "Link copied ✓" : "Share profile ↗"}</button>
            <a className="text-btn" href={`https://wa.me/?text=${encodeURIComponent("View this Trystpilot profile: " + shareUrl)}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>
          </div>
          {profile?.social_links && Object.entries(profile.social_links).filter(([, value]) => typeof value === "string" && value.startsWith("https://")).map(([label, url]) => <p key={label}><a href={url} target="_blank" rel="noreferrer">{label} ↗</a></p>)}
        </section>

        <section className="profile-review-list">
          <h2>Reviews received</h2>
          {reviews.length ? reviews.map(review => (
            <article className="profile-review-item" key={review.id}>
              <div className="review-item-top"><span>{review.category === "Casual & Hookups" ? "Casual Connections" : review.category}</span><span>{review.rating}/5 <StarRating score={review.rating} /> <span className={`rating-flag ${flagTone(review.rating)}`} role="img" aria-label={flagLabel(review.rating)} title={flagLabel(review.rating)}>⚑︎</span> · {new Date(review.created_at).toLocaleDateString("en-GB")}</span></div>
              <h3>{review.headline}</h3>
              <p>{review.body}</p>
              <small>{review.reviewer_is_anonymous || !review.reviewer_display_name ? "Anonymous reviewer" : review.reviewer_profile_slug ? <Link href={"/profile/"+review.reviewer_profile_slug}>{review.reviewer_display_name}</Link> : review.reviewer_display_name}</small>
            </article>
          )) : <p>No approved reviews are published on this profile yet.</p>}
        </section>
        {member && <section className="profile-review-list">
          <h2>Reviews given</h2>
          <p>Approved reviews written by this member. These contributions do not count towards their own average rating.</p>
          {contributions.length ? contributions.map(item => (
            <article className="profile-review-item" key={item.id}>
              <div className="review-item-top"><span>{item.category}</span><span>{item.rating}/5 · {new Date(item.created_at).toLocaleDateString("en-GB")}</span></div>
              <h3>{item.headline}</h3><p>{item.body}</p>
              {item.reviewed_people && <small>Review about <Link href={"/profile/"+item.reviewed_people.public_slug}>{item.reviewed_people.public_first_name} · {item.reviewed_people.town}</Link></small>}
            </article>
          )) : <p>No approved contributions yet.</p>}
        </section>}
        <p className="sample-note">Reviews reflect individual experiences and are published only after moderation. Email addresses, phone numbers and dates of birth are not displayed.</p>
      </div>
      {showReview && profile && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowReview(false); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
          <button className="modal-close" onClick={() => setShowReview(false)} aria-label="Close">×</button>
          <div className="eyebrow dark">SHARE WITH CARE</div><h2 id="review-title">Review<br/><em>{profile.public_first_name}.</em></h2>
          <p>You must have a Trystpilot member account and complete your member profile before submitting. All submissions are held for moderation.</p>
          <form onSubmit={submitReview}>
            <label>Person’s mobile number<input type="tel" value={targetMobile} onChange={e=>setTargetMobile(e.target.value)} required placeholder="Enter the mobile number linked to this profile" /></label><p className="portal-note">This is checked privately against the profile and is never shown publicly.</p><label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option>Dating</option><option>Relationships</option><option>Casual &amp; Hookups</option></select></label>
            <label>Rating<select value={rating} onChange={e => setRating(e.target.value)}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Mixed</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label>
            <label>Headline<input value={headline} onChange={e => setHeadline(e.target.value)} minLength={5} maxLength={120} required /></label>
            <label>Your experience<textarea rows={5} value={body} onChange={e => setBody(e.target.value)} minLength={20} maxLength={3000} required placeholder="Describe only what you personally experienced. Avoid identifying details." /></label>
            <label className="consent"><input type="checkbox" required /> This is my first-hand experience and contains no identifying personal information.</label>
            {message && <p className="portal-note" role="status">{message} <a href="/account/register" target="_blank" rel="noreferrer">Create account</a> · <a href="/account/login" target="_blank" rel="noreferrer">Sign in</a> · <a href="/account" target="_blank" rel="noreferrer">Complete profile</a></p>}
            <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Submitting…" : "Submit for moderation"} ↗</button>
          </form>
        </section>
      </div>}
    </main>
  );
}
