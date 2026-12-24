"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import MemberNotifications from "@/app/components/member-notifications";

type Review = {
  id: string;
  person_id: string;
  category: string;
  rating: number;
  headline: string;
  body: string;
  status: string;
  created_at: string;
};
type Person = { id: string; public_slug: string; public_first_name: string; town: string };
type ReceivedReview = Review & { reviewer_display_name: string | null; reviewer_is_anonymous: boolean };
type MemberAmendment = { id: string; review_id: string; request_type: string; explanation: string; status: string; created_at: string };
type ReviewDraft = { id: string; person_first_name: string; person_town: string | null; person_mobile: string; person_gender: string | null; category: string; rating: number; headline: string; body: string; updated_at: string };

const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const statusLabel = (value: string) => ({ pending: "Awaiting moderation", approved: "Published", rejected: "Not approved", removed: "Removed" } as Record<string, string>)[value] || value;

export default function MemberDashboard() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("Member");
  const [slug, setSlug] = useState("");
  const [needsTown, setNeedsTown] = useState(false);
  const [given, setGiven] = useState<Review[]>([]);
  const [received, setReceived] = useState<ReceivedReview[]>([]);
  const [amendments, setAmendments] = useState<MemberAmendment[]>([]);
  const [draft, setDraft] = useState<ReviewDraft | null>(null);
  const [draftLoadError, setDraftLoadError] = useState("");
  const [draftEditing, setDraftEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<"given" | "received">("given");
  const [editing, setEditing] = useState<Review | null>(null);
  const [category, setCategory] = useState("Dating");
  const [rating, setRating] = useState("5");
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [amendmentTarget, setAmendmentTarget] = useState<Review | null>(null);
  const [amendmentType, setAmendmentType] = useState<"correction" | "removal">("correction");
  const [amendmentExplanation, setAmendmentExplanation] = useState("");
  const [proposedCategory, setProposedCategory] = useState("");
  const [proposedRating, setProposedRating] = useState("");
  const [proposedHeadline, setProposedHeadline] = useState("");
  const [proposedBody, setProposedBody] = useState("");
  const dateInputValue = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  };
  const initialEndDate = dateInputValue(new Date());
  const initialStart = new Date();
  initialStart.setDate(initialStart.getDate() - 29);
  const [viewsStart, setViewsStart] = useState(dateInputValue(initialStart));
  const [viewsEnd, setViewsEnd] = useState(initialEndDate);
  const [profileViews, setProfileViews] = useState(0);
  const [viewsLoading, setViewsLoading] = useState(true);
  const [viewsError, setViewsError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/account/login?next=/account"); return; }
    const [memberResult, givenResult, peopleResult, amendmentResult, draftResult] = await Promise.all([
      supabase.from("member_profiles").select("display_name,public_slug,town,profile_completed_at").eq("id", user.id).maybeSingle(),
      supabase.from("reviews").select("id,person_id,category,rating,headline,body,status,created_at").eq("author_id", user.id).order("created_at", { ascending: false }),
      supabase.from("reviewed_people").select("id,public_slug,public_first_name,town").eq("member_match_id", user.id).eq("publication_status", "approved"),
      supabase.from("review_amendment_requests").select("id,review_id,request_type,explanation,status,created_at").eq("author_id", user.id).order("created_at", { ascending: false }),
      supabase.from("review_drafts").select("id,person_first_name,person_town,person_mobile,person_gender,category,rating,headline,body,updated_at").eq("author_id", user.id).maybeSingle()
    ]);
    setName(memberResult.data?.display_name || user.user_metadata?.display_name || "Member");
    setNeedsTown(!memberResult.data?.town || !memberResult.data?.profile_completed_at);
    setSlug(memberResult.data?.public_slug || "");
    setGiven((givenResult.data || []) as Review[]);
    setAmendments((amendmentResult.data || []) as MemberAmendment[]);
    setDraft((draftResult.data || null) as ReviewDraft | null);
    setDraftLoadError(draftResult.error?.message || "");
    const people = (peopleResult.data || []) as Person[];
    if (people.length) {
      const receivedResult = await supabase.from("reviews")
        .select("id,person_id,category,rating,headline,body,status,created_at,reviewer_display_name,reviewer_is_anonymous")
        .in("person_id", people.map(person => person.id))
        .eq("status", "approved")
        .order("created_at", { ascending: false });
      setReceived((receivedResult.data || []) as ReceivedReview[]);
    } else setReceived([]);
    if (memberResult.error || givenResult.error || peopleResult.error || amendmentResult.error || draftResult.error) setNotice("Some account information could not be loaded. Please refresh the page.");
    setLoading(false);
  }, [router, supabase]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let active = true;
    async function loadProfileViews() {
      setViewsLoading(true);
      setViewsError("");
      if (!viewsStart || !viewsEnd || viewsEnd < viewsStart) {
        setViewsError("Choose a valid date range.");
        setViewsLoading(false);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (active) setViewsLoading(false); return; }
      const { data, error } = await supabase.rpc("get_my_profile_views", {
        p_start_date: viewsStart,
        p_end_date: viewsEnd
      });
      if (!active) return;
      if (error) setViewsError(error.message);
      else setProfileViews(Number(data || 0));
      setViewsLoading(false);
    }
    void loadProfileViews();
    return () => { active = false; };
  }, [supabase, viewsStart, viewsEnd]);

  function startEdit(review: Review) {
    setEditing(review);
    setCategory(review.category);
    setRating(String(review.rating));
    setHeadline(review.headline);
    setBody(review.body);
    setNotice("");
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setBusy(true); setNotice("");
    const { error } = await supabase.rpc("member_update_own_pending_review", {
      p_review_id: editing.id, p_category: category, p_rating: Number(rating),
      p_headline: headline, p_body: body
    });
    if (error) setNotice(error.message);
    else { setEditing(null); setNotice("Your pending review has been updated."); await load(); }
    setBusy(false);
  }

  function requestAmendment(review: Review) {
    setAmendmentTarget(review);
    setAmendmentType("correction");
    setAmendmentExplanation("");
    setProposedCategory(review.category);
    setProposedRating(String(review.rating));
    setProposedHeadline(review.headline);
    setProposedBody(review.body);
  }

  async function submitAmendment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!amendmentTarget) return;
    setBusy(true); setNotice("");
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/account/login"); setBusy(false); return; }
    const { error } = await supabase.from("review_amendment_requests").insert({
      review_id: amendmentTarget.id,
      author_id: user.id,
      request_type: amendmentType,
      explanation: amendmentExplanation.trim(),
      proposed_category: amendmentType === "correction" ? proposedCategory : null,
      proposed_rating: amendmentType === "correction" ? Number(proposedRating) : null,
      proposed_headline: amendmentType === "correction" ? proposedHeadline.trim() : null,
      proposed_body: amendmentType === "correction" ? proposedBody.trim() : null
    });
    if (error) setNotice(error.message);
    else {
      setAmendmentTarget(null);
      setNotice("Your request has been recorded for moderation. The published version remains unchanged until a moderator reviews it.");
      await load();
    }
    setBusy(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  if (loading) return <main className="portal-page"><section className="portal-card"><p>Loading your dashboard…</p></section></main>;

  const average = received.length ? (received.reduce((sum, review) => sum + review.rating, 0) / received.length).toFixed(1) : "—";

  return <main className="admin-page member-dashboard">
    <header className="portal-header">
      <Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link>
      <div className="member-dashboard-nav"><span>YOUR ACCOUNT</span><MemberNotifications /><button type="button" onClick={signOut}>Sign out</button></div>
    </header>
    <div className="admin-main">
      <div className="admin-welcome">
        <div><div className="eyebrow dark">MEMBER DASHBOARD</div><h1>Welcome<br/><em>{name}.</em></h1></div>
        <p>Your personal space to manage your reviews, profile and account. You can update your details whenever you want.</p>
      </div>
      {notice && <p className="portal-note" role="status">{notice}</p>}
      {needsTown && <section className="admin-panel"><h2>Complete your public profile</h2><p>Your town or city is required for every public member profile. Add it here to make your profile visible in Trystpilot search. Your town is public, but your mobile number and email address remain private. You can change it later if you move.</p><Link className="primary-btn" href="/account/settings?onboarding=1">Add my town and complete profile ↗</Link></section>}
      <section className="admin-panel member-review-start-panel">
        <div className="admin-panel-heading"><div><h2>Share an experience</h2><p>Write a review about someone directly from your account. You do not need to return to the homepage.</p></div></div>
        <Link className="primary-btn" href="/?review=1">Write a review ↗</Link>
      </section>
      <div className="admin-metrics member-metrics">
        <article><span>Reviews given</span><strong>{given.length}</strong><small>All submission statuses</small></article>
        <article><span>Reviews received</span><strong>{received.length}</strong><small>Approved reviews</small></article>
        <article><span>Average rating</span><strong>{average}</strong><small>Based on approved feedback</small></article>
      </div>
      <section className="admin-panel member-views-panel">
        <div className="admin-panel-heading"><div><h2>Profile views</h2><p>See how many times your public profile has been viewed during a period you choose.</p></div></div>
        <div className="member-views-summary">
          <div className="member-views-total"><strong>{viewsLoading ? "…" : profileViews.toLocaleString("en-GB")}</strong><span>Profile views in selected period</span></div>
          <div className="member-views-dates">
            <label>From <input type="date" value={viewsStart} max={viewsEnd || undefined} onChange={event => setViewsStart(event.target.value)} /></label>
            <label>To <input type="date" value={viewsEnd} min={viewsStart || undefined} max={initialEndDate} onChange={event => setViewsEnd(event.target.value)} /></label>
          </div>
        </div>
        {viewsError && <p className="portal-note" role="status">{viewsError}</p>}
        <div className="member-views-presets">
          <button type="button" onClick={() => { const end = new Date(); const start = new Date(); start.setDate(start.getDate() - 6); setViewsStart(dateInputValue(start)); setViewsEnd(dateInputValue(end)); }}>Last 7 days</button>
          <button type="button" onClick={() => { const end = new Date(); const start = new Date(); start.setDate(start.getDate() - 29); setViewsStart(dateInputValue(start)); setViewsEnd(dateInputValue(end)); }}>Last 30 days</button>
          <button type="button" onClick={() => { const end = new Date(); const start = new Date(); start.setDate(start.getDate() - 89); setViewsStart(dateInputValue(start)); setViewsEnd(dateInputValue(end)); }}>Last 90 days</button>
        </div>
        <p className="sample-note">Your own visits are not counted. View totals are recorded without storing visitors’ names or contact details.</p>
      </section>
      <section className="admin-panel member-quick-links">
        <div className="admin-panel-heading"><div><h2>Manage your account</h2><p>Everything you need is here. Profile extras are optional.</p></div></div>
        <div className="member-link-grid">
          <Link href="/account/settings"><strong>Edit my profile</strong><span>Name, town, bio, interests, photos and social links ↗</span></Link>
          <Link href="/account/profile"><strong>Profile picture</strong><span>Upload or change your picture ↗</span></Link>
          {slug && <Link href={"/profile/" + slug}><strong>View public profile</strong><span>See how your profile appears to others ↗</span></Link>}
          <Link href="/account/forgot-password"><strong>Password help</strong><span>Request a password reset ↗</span></Link>
          <Link href="/contact"><strong>Contact support</strong><span>Get help from the Trystpilot team ↗</span></Link>
        </div>
      </section>
      <section className="admin-panel member-drafts-panel">
        <div className="admin-panel-heading"><div><h2>Your saved draft</h2><p>This review is private and has not been submitted or published. Complete your member profile before submitting it.</p></div><span className="member-review-status">Draft</span></div>
        {draftLoadError ? <p className="portal-note" role="alert">We couldn’t load your saved draft: {draftLoadError}. Please refresh the page or contact support if this continues.</p> : !draft ? <p className="member-empty">You don’t currently have a saved review draft. If you start a review before completing your member profile, it will be saved here automatically.</p> : <>
        <article className="member-review-card">
          <div className="member-review-meta"><span>{draft.category} · {draft.rating}/5</span><span>Saved {dateLabel(draft.updated_at)}</span></div>
          {draftEditing ? <form onSubmit={async event => { event.preventDefault(); setBusy(true); const { error } = await supabase.from("review_drafts").update({ person_first_name: draft.person_first_name.trim(), person_town: draft.person_town?.trim() || null, person_mobile: draft.person_mobile.trim(), person_gender: draft.person_gender || null, category: draft.category, rating: draft.rating, headline: draft.headline.trim(), body: draft.body.trim(), updated_at: new Date().toISOString() }).eq("id", draft.id); if (error) setNotice(error.message); else { setDraftEditing(false); setNotice("Draft updated."); await load(); } setBusy(false); }}>
            <label>Person's first name<input required maxLength={40} value={draft.person_first_name} onChange={e=>setDraft({...draft,person_first_name:e.target.value})}/></label>
            <label>Town or city<input maxLength={80} value={draft.person_town || ""} onChange={e=>setDraft({...draft,person_town:e.target.value})}/></label>
            <label>Person's mobile number<input required value={draft.person_mobile} onChange={e=>setDraft({...draft,person_mobile:e.target.value})}/></label>
            <label>Gender<select value={draft.person_gender || ""} onChange={e=>setDraft({...draft,person_gender:e.target.value || null})}><option value="">Prefer not to say</option><option>Woman</option><option>Man</option><option>Non-binary</option></select></label>
            <label>Category<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}><option>Dating</option><option>Relationships</option><option>Casual &amp; Hookups</option></select></label>
            <label>Rating<select value={draft.rating} onChange={e=>setDraft({...draft,rating:Number(e.target.value)})}>{[5,4,3,2,1].map(v=><option key={v} value={v}>{v}/5</option>)}</select></label>
            <label>Headline<input required minLength={5} maxLength={120} value={draft.headline} onChange={e=>setDraft({...draft,headline:e.target.value})}/></label>
            <label>Your experience<textarea required minLength={20} maxLength={3000} value={draft.body} onChange={e=>setDraft({...draft,body:e.target.value})}/></label>
            <div className="member-review-actions"><button type="submit" disabled={busy}>Save changes</button><button type="button" onClick={()=>setDraftEditing(false)}>Cancel</button></div>
          </form> : <><h3>{draft.headline}</h3><p>{draft.body}</p><small>For {draft.person_first_name}{draft.person_town ? " · " + draft.person_town : ""}</small></>}
        </article>
        {needsTown && <p className="portal-note">Finish adding your town and completing your profile before publishing.</p>}
        <div className="member-review-actions">
          <button type="button" onClick={()=>setDraftEditing(!draftEditing)}> {draftEditing ? "Close editor" : "Edit draft"} </button>
          <button type="button" disabled={busy || needsTown} onClick={async()=>{ if(!window.confirm("Publish this review for moderation? It will be submitted using your saved details.")) return; setBusy(true); setNotice(""); try { const {data:{user}}=await supabase.auth.getUser(); if(!user) throw new Error("Please sign in again."); const {data:check,error:checkError}=await supabase.rpc("check_potential_duplicate",{p_mobile_number:draft.person_mobile}); if(checkError) throw checkError; const match=Array.isArray(check)?check[0]:check; const isDuplicate=!!match?.matched; if(isDuplicate && !window.confirm("Potential duplicate: "+Number(match.previous_review_count||0)+" existing reviews are linked to this mobile number. If you continue, this submission will be sent to the admin team for manual moderation. Continue?")) return; const locationResponse=draft.person_town ? await fetch("/api/geocode?q="+encodeURIComponent(draft.person_town)) : null; const location=locationResponse?.ok ? await locationResponse.json() : null; const {data:submitted,error}=await supabase.rpc("submit_experience",{p_first_name:draft.person_first_name,p_town:draft.person_town || "Location not added",p_gender:draft.person_gender,p_latitude:location?.lat ? Number(location.lat) : null,p_longitude:location?.lon ? Number(location.lon) : null,p_target_mobile_number:draft.person_mobile,p_category:draft.category,p_rating:draft.rating,p_headline:draft.headline,p_body:draft.body}); if(error) throw error; if(isDuplicate && submitted?.person_id){const {error:flagError}=await supabase.rpc("mark_latest_review_potential_duplicate",{p_person_id:submitted.person_id});if(flagError)throw flagError;} await supabase.from("review_drafts").delete().eq("id",draft.id); setNotice(isDuplicate?"Potential duplicate submitted to the admin team for manual moderation.":"Your review has been submitted for moderation."); await load(); } catch(error) { setNotice(error instanceof Error ? error.message : "Could not publish this draft."); } finally { setBusy(false); } }}>{busy ? "Working…" : "Publish"}</button>
          <button type="button" disabled={busy} onClick={async()=>{ if(!window.confirm("Permanently delete this saved draft?")) return; setBusy(true); const {error}=await supabase.from("review_drafts").delete().eq("id",draft.id); if(error) setNotice(error.message); else { setDraft(null); setNotice("Draft deleted."); } setBusy(false); }}>Delete</button>
        </div>
        {needsTown && <Link className="primary-btn" href="/account/settings?onboarding=1">Complete my profile ↗</Link>}
        </>}
      </section>
      <section className="admin-panel">
        <div className="admin-panel-heading"><div><h2>Your reviews</h2><p>Keep track of the feedback you have shared and the feedback published about you.</p></div></div>
        <div className="member-tabs">
          <button type="button" className={tab === "given" ? "active" : ""} onClick={() => setTab("given")}>Reviews I've given ({given.length})</button>
          <button type="button" className={tab === "received" ? "active" : ""} onClick={() => setTab("received")}>Reviews I've received ({received.length})</button>
        </div>
        {tab === "given" ? (
          given.length ? <div className="member-review-list">{given.map(review => <article className="member-review-card" key={review.id}>
            <div className="member-review-meta"><span>{review.category} · {review.rating}/5</span><span className={"member-review-status status-" + review.status}>{statusLabel(review.status)}</span></div>
            <h3>{review.headline}</h3><p>{review.body}</p><small>Submitted {dateLabel(review.created_at)}</small>
            {amendments.filter(item => item.review_id === review.id).length > 0 && <div className="member-amendment-history"><strong>Amendment history</strong>{amendments.filter(item => item.review_id === review.id).map(item => <p key={item.id}>{item.request_type === "removal" ? "Removal request" : "Correction request"} · {({ open: "Awaiting moderation", investigating: "Being reviewed", approved: "Approved", declined: "Declined" } as Record<string,string>)[item.status] || item.status} · {dateLabel(item.created_at)}</p>)}</div>}
            <div className="member-review-actions">
              {review.status === "pending" && <button type="button" className="text-btn" onClick={() => startEdit(review)}>Edit review ↗</button>}
              {review.status === "approved" && <button type="button" className="text-btn" disabled={busy} onClick={() => requestAmendment(review)}>Edit published review ↗</button>}
              {review.status === "rejected" && <button type="button" className="text-btn" onClick={() => startEdit(review)}>Edit and resubmit for review ↗</button>}
            </div>
          </article>)}</div> : <p className="member-empty">You haven't submitted any reviews yet. When you do, you'll be able to track them here.</p>
        ) : (
          received.length ? <div className="member-review-list">{received.map(review => <article className="member-review-card" key={review.id}>
            <div className="member-review-meta"><span>{review.category} · {review.rating}/5</span><span>{dateLabel(review.created_at)}</span></div>
            <h3>{review.headline}</h3><p>{review.body}</p><small>{review.reviewer_is_anonymous || !review.reviewer_display_name ? "Anonymous reviewer" : "By " + review.reviewer_display_name}</small>
          </article>)}</div> : <p className="member-empty">There are no approved reviews on your profile yet. If someone leaves feedback linked to your registered mobile number, it will appear here once approved.</p>
        )}
      </section>
      <p className="sample-note">Reviews you've written never contribute to your own received rating. Published reviews remain subject to Trystpilot's moderation and correction process.</p>
    </div>
    {amendmentTarget && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setAmendmentTarget(null); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="amendment-title">
        <button className="modal-close" type="button" onClick={() => setAmendmentTarget(null)} aria-label="Close">×</button>
        <div className="eyebrow dark">PUBLISHED REVIEW</div><h2 id="amendment-title">Request a<br/><em>change.</em></h2>
        <p>Suggest your changes here. A moderator will review them before anything changes publicly. If the revised rating is 3 stars or below, or the text triggers a safety check, it will return to the moderation queue for re-verification. The original published version is retained in the amendment history.</p>
        <form onSubmit={submitAmendment}>
          <label>What do you need? <select value={amendmentType} onChange={event => setAmendmentType(event.target.value as "correction" | "removal")}><option value="correction">Correct or update this review</option><option value="removal">Request removal of this review</option></select></label>
          <label>Explain your request <textarea rows={3} required minLength={10} maxLength={2000} value={amendmentExplanation} onChange={event => setAmendmentExplanation(event.target.value)} placeholder="Explain what needs changing and why."/></label>
          {amendmentType === "correction" && <>
            <p className="sample-note">Suggested corrected wording (edit any fields that need changing).</p>
            <label>Category <select value={proposedCategory} onChange={event => setProposedCategory(event.target.value)}><option>Dating</option><option>Relationships</option><option>Casual &amp; Hookups</option></select></label>
            <label>Rating <select value={proposedRating} onChange={event => setProposedRating(event.target.value)}>{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} / 5</option>)}</select></label>
            <label>Headline <input value={proposedHeadline} onChange={event => setProposedHeadline(event.target.value)} required minLength={5} maxLength={120}/></label>
            <label>Review text <textarea rows={5} value={proposedBody} onChange={event => setProposedBody(event.target.value)} required minLength={20} maxLength={3000}/></label>
          </>}
          <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Sending request…" : "Send to moderation"} ↗</button>
        </form>
      </section>
    </div>}
    {editing && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setEditing(null); }}>
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-member-review-title">
        <button className="modal-close" type="button" onClick={() => setEditing(null)} aria-label="Close">×</button>
        <div className="eyebrow dark">PENDING REVIEW</div><h2 id="edit-member-review-title">Edit your<br/><em>review.</em></h2>
        <p>You can edit a pending review or correct and resubmit a rejected one. Any resubmission goes back to manual moderation. Published reviews must be changed through a moderator-reviewed correction request.</p>
        <form onSubmit={saveEdit}>
          <label>Category<select value={category} onChange={event => setCategory(event.target.value)}><option>Dating</option><option>Relationships</option><option>Casual &amp; Hookups</option></select></label>
          <label>Rating<select value={rating} onChange={event => setRating(event.target.value)}>{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} / 5</option>)}</select></label>
          <label>Headline<input value={headline} onChange={event => setHeadline(event.target.value)} required minLength={5} maxLength={120}/></label>
          <label>Your experience<textarea rows={5} value={body} onChange={event => setBody(event.target.value)} required minLength={20} maxLength={3000}/></label>
          <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"} ↗</button>
        </form>
      </section>
    </div>}
  </main>;
}
