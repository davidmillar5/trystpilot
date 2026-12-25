"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";

const categories = ["All experiences", "Dating", "Relationships", "Casual & Hookups"];
const categoryLabel = (value: string) => value === "Casual & Hookups" ? "Casual Connections" : value;
function StarRating({ score, className = "" }: { score: number; className?: string }) { return <span className={`rating-stars ${className}`} role="img" aria-label={`${score} out of 5 stars`}>{[1,2,3,4,5].map((star) => <span className={star <= Math.round(score) ? "filled" : "empty"} key={star}>{star <= Math.round(score) ? "★" : "☆"}</span>)}</span>; }

const ratingFlagTone = (value: string) => Number(value) >= 3.6 ? "green" : Number(value) >= 3 ? "amber" : "red";
const ratingFlagLabel = (value: string) => Number(value) >= 3.6 ? "Green flag: positive rating" : Number(value) >= 3 ? "Amber flag: mixed rating" : "Red flag: low rating";
const examples = [
  { category: "Dating", rating: "4.0", title: "A genuinely thoughtful first date", body: "Good communication, clear plans and a relaxed experience. An example review showing the kind of first-person feedback this community is for.", tag: "Communication", date: "Example review" },
  { category: "Relationships", rating: "2.0", title: "We wanted different things", body: "The experience became difficult when expectations were not discussed openly. This sample demonstrates a measured, personal account.", tag: "Expectations", date: "Example review" },
  { category: "Casual & Hookups", rating: "3.0", title: "Clear expectations make a difference", body: "A casual connection worked best when we were both open about what we wanted. Reviews should focus on your own experience, not speculation or personal details.", tag: "Expectations", date: "Example review" }
];

export default function Home() {
  const [isSignedIn, setIsSignedIn] = useState(false);
  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getSession().then(({ data }) => setIsSignedIn(!!data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(!!session);
    });
    return () => subscription.unsubscribe();
  }, []);

  const [category, setCategory] = useState("All experiences");
  const [query, setQuery] = useState("");
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [searchMode, setSearchMode] = useState<"profiles" | "reviews">("profiles");
  const [searchFirstName, setSearchFirstName] = useState("");
  const [searchArea, setSearchArea] = useState("");
  const [townSuggestions, setTownSuggestions] = useState<string[]>([]);
  const [townSuggestionsOpen, setTownSuggestionsOpen] = useState(false);
  const [searchRadius, setSearchRadius] = useState("");
  const [searchGender, setSearchGender] = useState("");
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submissionAutoApproved, setSubmissionAutoApproved] = useState(false);
  const [submissionMatch, setSubmissionMatch] = useState<{ public_slug: string; previous_review_count: number; profile_is_public: boolean } | null>(null);
  const [personFirstName, setPersonFirstName] = useState("");
  const [personTown, setPersonTown] = useState("");
  const [personAge, setPersonAge] = useState("");
  const [personMobile, setPersonMobile] = useState("");
  const [personGender, setPersonGender] = useState("");
  const [reviewCategory, setReviewCategory] = useState("Dating");
  const [reviewRating, setReviewRating] = useState("5");
  const [reviewHeadline, setReviewHeadline] = useState("");
  const [reviewBody, setReviewBody] = useState("");
  const [submissionMessage, setSubmissionMessage] = useState("");
  const [duplicateWarning, setDuplicateWarning] = useState<{count:number}|null>(null);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showClaim, setShowClaim] = useState(false);
  const [publishedReviews, setPublishedReviews] = useState<any[]>([]);

  async function loadPublishedReviews() {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("reviewed_people")
      .select("public_slug,public_first_name,reviews!inner(id,category,rating,headline,body,created_at,reviewer_display_name,reviewer_is_anonymous,reviewer_profile_slug,reviewed_person_age,reviewed_person_town,author_id)")
      .eq("publication_status", "approved")
      .eq("reviews.status", "approved")
      .order("created_at", { foreignTable: "reviews", ascending: false })
      .limit(30);
    if (error) {
      console.error("Unable to load homepage reviews:", error.message);
      return;
    }
    const realReviews = (data || []).flatMap((person: any) =>
      (person.reviews || []).map((review: any) => ({
        id: review.id,
        publicSlug: person.public_slug,
        reviewedPersonFirstName: person.public_first_name,
        reviewedPersonAge: review.reviewed_person_age,
        reviewedPersonTown: review.reviewed_person_town,
        category: review.category,
        rating: String(review.rating),
        title: review.headline,
        body: review.body,
        reviewerDisplayName: review.reviewer_display_name,
                reviewerProfileSlug: review.reviewer_profile_slug,
        tag: "Community review",
        date: new Date(review.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
        isExample: false
      }))
    ).sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 3);
    setPublishedReviews(realReviews);
  }

  useEffect(() => {
    loadPublishedReviews();
    const params = new URLSearchParams(window.location.search);
    if (params.get("review") === "1") setShowForm(true);
  }, []);

  useEffect(() => {
    const value = searchArea.trim();
    if (value.length < 2) { setTownSuggestions([]); setTownSuggestionsOpen(false); return; }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/towns?q=${encodeURIComponent(value)}`);
        const result = response.ok ? await response.json() : { suggestions: [] };
        if (!cancelled) { setTownSuggestions(result.suggestions || []); setTownSuggestionsOpen(true); }
      } catch {
        if (!cancelled) { setTownSuggestions([]); setTownSuggestionsOpen(false); }
      }
    }, 250);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [searchArea]);

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmissionMessage("");
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setSubmissionMessage("Please create an account or sign in before submitting. Your draft is still here.");
        return;
      }
      const { data: memberProfile } = await supabase.from("member_profiles").select("profile_completed_at").eq("id", user.id).maybeSingle();
      if (!memberProfile?.profile_completed_at) {
        const { error: draftError } = await supabase.from("review_drafts").upsert({
          author_id: user.id,
          person_first_name: personFirstName.trim(),
          person_town: personTown.trim() || null,
          person_age: personAge ? Number(personAge) : null,
          person_mobile: personMobile.trim(),
          person_gender: personGender || null,
          category: reviewCategory,
          rating: Number(reviewRating),
          headline: reviewHeadline.trim(),
          body: reviewBody.trim(),
          updated_at: new Date().toISOString()
        }, { onConflict: "author_id" });
        if (draftError) throw draftError;
        setSubmissionMessage("Your review has been saved securely in Drafts. Complete your member profile, then return to your dashboard to view it.");
        return;
      }
      if (!duplicateAcknowledged) {
        const { data: duplicateCheck, error: duplicateError } = await supabase.rpc("check_potential_duplicate", { p_mobile_number: personMobile.trim() });
        if (duplicateError) throw duplicateError;
        const duplicate = Array.isArray(duplicateCheck) ? duplicateCheck[0] : duplicateCheck;
        if (duplicate?.matched) { setDuplicateWarning({ count: Number(duplicate.previous_review_count || 0) }); return; }
      }
      const locationResponse = personTown.trim() ? await fetch(`/api/geocode?q=${encodeURIComponent(personTown.trim())}`) : null;
      const location = locationResponse?.ok ? await locationResponse.json() : null;
      const { data: submissionResult, error } = await supabase.rpc("submit_experience", {
        p_first_name: personFirstName,
        p_town: personTown.trim() || "Location not added",
        p_person_age: personAge ? Number(personAge) : null,
        p_gender: personGender || null,
        p_latitude: location?.lat ? Number(location.lat) : null,
        p_longitude: location?.lon ? Number(location.lon) : null,
        p_target_mobile_number: personMobile.trim(),
        p_category: reviewCategory,
        p_rating: Number(reviewRating),
        p_headline: reviewHeadline,
        p_body: reviewBody
      });
      if (error) throw error;
      await supabase.from("review_drafts").delete().eq("author_id", user.id);
      const matchResult = submissionResult as { person_id?: string; public_slug?: string; potential_match_found?: boolean; previous_review_count?: number; profile_is_public?: boolean; auto_approved?: boolean } | null;
      setSubmissionMatch(matchResult?.potential_match_found && matchResult.public_slug ? { public_slug: matchResult.public_slug, previous_review_count: Number(matchResult.previous_review_count || 0), profile_is_public: !!matchResult.profile_is_public } : null);
      if (duplicateAcknowledged && matchResult?.person_id) { const { error: flagError } = await supabase.rpc("mark_latest_review_potential_duplicate", { p_person_id: matchResult.person_id }); if (flagError) throw flagError; }
      setSubmissionAutoApproved(!!matchResult?.auto_approved && !duplicateAcknowledged);
      setDuplicateWarning(null); setDuplicateAcknowledged(false);
      setSubmitted(true);
      if (matchResult?.auto_approved) await loadPublishedReviews();
      setPersonFirstName(""); setPersonTown(""); setPersonAge(""); setPersonMobile(""); setPersonGender(""); setReviewHeadline(""); setReviewBody("");
    } catch (error) {
      setSubmissionMessage(error instanceof Error ? error.message : "We couldn't submit your experience. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function runAdvancedSearch() {
    setSearching(true); setSearchMessage(""); setHasSearched(true); setLiveResults([]);
    try {
      const supabase = createClient();
      const townInput = searchArea.trim();
      // Autocomplete labels can include a county (e.g. "Three Bridges, West Sussex")
      // while the stored town is just "Three Bridges". Match the town portion too.
      const townName = townInput.split(",")[0].trim();
      let centre: { lat: number; lon: number } | null = null;
      if (searchRadius && townInput) {
        const geoResponse = await fetch(`/api/geocode?q=${encodeURIComponent(townInput)}`);
        const geo = await geoResponse.json();
        if (!geoResponse.ok || !geo?.lat || !geo?.lon) throw new Error("We couldn't locate that town or postcode. Please check it and try again.");
        centre = { lat: Number(geo.lat), lon: Number(geo.lon) };
      }

      if (searchMode === "profiles") {
        let request = supabase.from("reviewed_people")
          .select("id,public_first_name,town,public_slug,gender,latitude,longitude")
          .eq("publication_status", "approved");
        if (searchFirstName.trim()) request = request.ilike("public_first_name", `%${searchFirstName.trim()}%`);
        if (townName) request = request.ilike("town", `%${townName}%`);
        if (searchGender) request = request.eq("gender", searchGender);
        const { data, error } = await request.order("public_first_name").limit(500);
        if (error) throw error;
        let matches = data || [];
        if (centre && searchRadius) {
          const radiusKm = Number(searchRadius) * 1.609344;
          matches = matches.filter((person: any) => {
            if (person.latitude == null || person.longitude == null) return false;
            const rad = (n: number) => n * Math.PI / 180;
            const dLat = rad(Number(person.latitude) - centre!.lat);
            const dLon = rad(Number(person.longitude) - centre!.lon);
            const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(centre!.lat)) * Math.cos(rad(Number(person.latitude))) * Math.sin(dLon / 2) ** 2;
            return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) <= radiusKm;
          });
        }
        // Registered profiles are searched independently of review records.
        // The RPC only accepts a town string, so pass the town portion without its county.
        const { data: memberMatches, error: memberError } = await supabase.rpc("search_public_member_profiles", {
          p_name: searchFirstName.trim() || null,
          p_town: townName || null
        });
        if (memberError) throw memberError;
        const existingSlugs = new Set(matches.map((person: any) => person.public_slug));
        const memberOnly = (memberMatches || [])
          .filter((member: any) => !existingSlugs.has(member.public_slug))
          .map((member: any) => ({
            id: "member-" + member.public_slug,
            public_first_name: member.display_name,
            town: member.town,
            public_slug: member.public_slug,
            gender: null,
            email_verified: !!member.email_verified,
            reviews: []
          }));
        matches = [...matches, ...memberOnly];
        setLiveResults(matches);
        if (!matches.length) setSearchMessage("No profiles matched those filters. Try another name or town.");
      } else {
        let request = supabase.from("reviewed_people")
          .select("id,public_first_name,town,public_slug,reviews!inner(id,category,rating,headline,body,created_at)")
          .eq("publication_status", "approved")
          .eq("reviews.status", "approved");
        if (searchFirstName.trim()) request = request.ilike("public_first_name", `%${searchFirstName.trim()}%`);
        if (townName) request = request.ilike("town", `%${townName}%`);
        if (category !== "All experiences") request = request.eq("reviews.category", category);
        const { data, error } = await request.order("created_at", { foreignTable: "reviews", ascending: false }).limit(500);
        if (error) throw error;
        let people = data || [];
        if (searchGender) {
          // Gender is attached to the reviewed-person record, so apply it only here.
          const { data: genderMatches, error: genderError } = await supabase.from("reviewed_people")
            .select("public_slug").eq("publication_status", "approved").eq("gender", searchGender);
          if (genderError) throw genderError;
          const allowed = new Set((genderMatches || []).map((person: any) => person.public_slug));
          people = people.filter((person: any) => allowed.has(person.public_slug));
        }
        if (centre && searchRadius) {
          const radiusKm = Number(searchRadius) * 1.609344;
          people = people.filter((person: any) => {
            if (person.latitude == null || person.longitude == null) return false;
            const rad = (n: number) => n * Math.PI / 180;
            const dLat = rad(Number(person.latitude) - centre!.lat);
            const dLon = rad(Number(person.longitude) - centre!.lon);
            const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(centre!.lat)) * Math.cos(rad(Number(person.latitude))) * Math.sin(dLon / 2) ** 2;
            return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) <= radiusKm;
          });
        }
        const reviews = people.flatMap((person: any) => (person.reviews || []).map((review: any) => ({
          ...review, public_slug: person.public_slug, public_first_name: person.public_first_name, town: person.town
        })));
        setLiveResults(reviews);
        if (!reviews.length) setSearchMessage("No published reviews matched those filters. Try another name, town or category.");
      }
    } catch (error) {
      setSearchMessage(error instanceof Error ? error.message : "Search is temporarily unavailable.");
      setLiveResults([]);
    } finally { setSearching(false); }
  }

  const homepageItems = [...publishedReviews, ...examples.slice(publishedReviews.length).map((item) => ({ ...item, isExample: true }))];
  const visible = useMemo(() => homepageItems.filter((item) =>
    (category === "All experiences" || item.category === category) &&
    (item.title + " " + item.body + " " + item.category).toLowerCase().includes(query.toLowerCase())
  ), [publishedReviews, category, query]);

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" className="brand-logo" /></a>
        <nav><a href="#reviews">Explore</a><a href="#profiles">Claim a profile</a><a href="#standards">Our standards</a><a href="/help">Help &amp; FAQ</a></nav>
        <div className="header-actions">{isSignedIn ? <a className="header-signin" href="/account">Your account</a> : <><a className="header-register" href="/account/register">Create account</a><a className="header-signin" href="/account/login">Sign in</a></>}</div>
      </header>

      <section className="hero">
        <div className="hero-glow" />
        <div className="eyebrow"><span className="eyebrow-line" /> A MORE THOUGHTFUL WAY TO DATE</div>
        <h1>Real experiences.<br /><em>Better decisions.</em></h1>
        <p className="hero-copy">Dating and relationships are personal. Learn from honest experiences, reflect on your own, and make choices with a little more confidence.</p>
        <div className="hero-actions"><a className="primary-btn" href="#reviews">Explore experiences <span>↘</span></a><button className="text-btn" onClick={() => { setShowForm(true); setSubmitted(false); }}>Share your story <span>↗</span></button></div>
        <div className="hero-note"><span className="note-star">✳</span> Built around respect, privacy and first-hand experiences.</div>
        <div className="hero-review-stack" aria-label="Illustrative example reviews">
          <article className="hero-review hero-review-back">
            <div className="hero-review-top"><span>RELATIONSHIPS</span><strong>4.0 <StarRating score={4} /></strong></div>
            <h3>Kindness matters</h3>
            <p>“I felt listened to and appreciated. The little things made the difference.”</p>
            <small>Illustrative example</small>
          </article>
          <article className="hero-review hero-review-front">
            <div className="hero-review-top"><span>DATING</span><strong>5.0 <StarRating score={5} /></strong></div>
            <h3>A lovely first date</h3>
            <p>“Easy conversation, thoughtful plans and a genuinely comfortable experience.”</p>
            <small>Illustrative example</small>
          </article>
          <article className="hero-review hero-review-small">
            <div className="hero-review-top"><span>CASUAL CONNECTIONS</span><strong>4.0 <i>★★★★★</i></strong></div>
            <h3>Clear from the start</h3>
            <p>“We were both honest about what we wanted.”</p>
            <small>Illustrative example</small>
          </article>
          <article className="hero-review hero-review-bubble hero-review-four">
            <div className="hero-review-top"><span>DATING</span><strong>4.0 <i>★★★★★</i></strong></div>
            <p>“Really thoughtful and easy to talk to.”</p>
          </article>
          <article className="hero-review hero-review-bubble hero-review-five">
            <div className="hero-review-top"><span>RELATIONSHIPS</span><strong>5.0 <i>★★★★★</i></strong></div>
            <p>“Made me feel valued and respected.”</p>
          </article>
        </div>
        <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
      </section>

      <section className="intro-strip"><div><span className="strip-number">01</span><span>Read real-world perspectives</span></div><div><span className="strip-number">02</span><span>Share with care and honesty</span></div><div><span className="strip-number">03</span><span>Help make dating more transparent</span></div></section>

      <section className="pathways" aria-label="Ways to use Trystpilot">
        <article className="pathway-card pathway-feedback">
          <div className="pathway-content">
            <span className="pathway-icon">♡</span>
            <h2>Give feedback</h2>
            <p>Share honest, first-hand feedback about your experience — positive, negative or somewhere in between. Help others make more informed dating decisions.</p>
            <div className="pathway-example-review"><div className="pathway-example-rating"><strong>5.0</strong><StarRating score={5} /><span className="rating-flag green" role="img" aria-label="Green flag: positive rating" title="Green flag: positive rating">⚑︎</span><small>EXAMPLE REVIEW</small></div><h3>A genuinely lovely first date</h3><p>“Conversation flowed naturally, plans were thoughtful and I felt comfortable being myself. A really positive experience.”</p></div>
          </div>
          <button className="pathway-link" onClick={() => { setShowForm(true); setSubmitted(false); }}>Leave feedback <span>↗</span></button>
        </article>
        <article className="pathway-card pathway-claim">
          <div className="pathway-content">
            <span className="pathway-icon">✦</span>
            <h2>Claim feedback</h2>
            <p>Claim your Trystpilot profile, share your profile link on dating apps or directly with potential dates, and let your past experiences help build trust before you meet.</p>
            <div className="pathway-platforms" aria-label="Examples of dating platforms">
              <span className="platform-app hinge"><img src="https://iconsdb.app/api/v1/icon/app-icons/hinge-dating-app-match-date.png?size=512" alt="Hinge app icon" /><b>Hinge</b></span>
              <span className="platform-app tinder"><img src="https://cdn.simpleicons.org/tinder/FFFFFF" alt="" /><b>Tinder</b></span>
              <span className="platform-app bumble"><img src="https://iconsdb.app/api/v1/icon/app-icons/bumble-dating-app-meet-date.png?size=512" alt="Bumble app icon" /><b>Bumble</b></span>
              <span className="platform-app badoo"><img src="https://cdn.simpleicons.org/badoo/FFFFFF" alt="" /><b>Badoo</b></span>
              <span className="platform-app okcupid"><img src="https://cdn.simpleicons.org/okcupid/FFFFFF" alt="" /><b>OkCupid</b></span>
              <span className="platform-app grindr"><img src="https://cdn-1.webcatalog.io/catalog/grindr/grindr-icon.png?v=1769992357032" alt="Grindr app icon" /><b>Grindr</b></span>
            </div>
            <p className="platforms-more">+ many more</p>
          </div>
          <a className="pathway-link" href="/claim">Build your profile <span>↗</span></a>
        </article>
      </section>

      <section className="reviews-section" id="reviews">
        <div className="section-heading"><div><div className="eyebrow dark"><span className="eyebrow-line" /> THE COMMUNITY JOURNAL</div><h2>Experiences worth<br /><em>learning from.</em></h2></div><p>Every story is a perspective, not a verdict. Browse thoughtful accounts shared to help others navigate modern relationships.</p></div>
        <div className="search-wrap"><span>⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search experiences, topics, themes or towns..." aria-label="Search experiences" /></div>
        <div className="advanced-search-toggle"><button className="text-btn" onClick={() => setAdvancedOpen(v => !v)}>{advancedOpen ? "− Hide" : "+ Open"} search</button></div>
        {advancedOpen && <div className="advanced-search-panel search-mode-panel">
          <div className="search-mode-switch" role="group" aria-label="Choose what to search">
            <button type="button" className={searchMode === "profiles" ? "search-mode-option active" : "search-mode-option"} onClick={() => { setSearchMode("profiles"); setHasSearched(false); setLiveResults([]); setSearchMessage(""); }}>Search profiles</button>
            <button type="button" className={searchMode === "reviews" ? "search-mode-option active" : "search-mode-option"} onClick={() => { setSearchMode("reviews"); setHasSearched(false); setLiveResults([]); setSearchMessage(""); }}>Search reviews</button>
          </div>
          <label>{searchMode === "profiles" ? "First name" : "Person's first name"}<input value={searchFirstName} onChange={e => setSearchFirstName(e.target.value)} placeholder="Enter a first name" maxLength={40} /></label>
          <label className="homepage-town-field">Town or postcode<input value={searchArea} onChange={e => { setSearchArea(e.target.value); setTownSuggestionsOpen(true); }} onFocus={() => { if (townSuggestions.length) setTownSuggestionsOpen(true); }} onBlur={() => window.setTimeout(() => setTownSuggestionsOpen(false), 150)} placeholder="e.g. Three Bridges or SW1A 1AA" maxLength={80} autoComplete="off" aria-autocomplete="list" aria-expanded={townSuggestionsOpen && townSuggestions.length > 0} />{townSuggestionsOpen && townSuggestions.length > 0 && <div className="town-suggestions homepage-town-suggestions" role="listbox" aria-label="Town suggestions">{townSuggestions.map((town) => <button type="button" className="town-suggestion" role="option" aria-selected={searchArea === town} key={town} onMouseDown={(event) => event.preventDefault()} onClick={() => { setSearchArea(town); setTownSuggestionsOpen(false); setTownSuggestions([]); }}>{town}</button>)}</div>}</label>
          <label>Within radius<select value={searchRadius} onChange={e => setSearchRadius(e.target.value)}><option value="">No radius (town match)</option>{Array.from({length:20},(_,i)=>(i+1)*5).map(miles=><option key={miles} value={String(miles)}>{miles} miles</option>)}</select></label>
          {searchMode === "reviews" && <label>Gender<select value={searchGender} onChange={e => setSearchGender(e.target.value)}><option value="">Any gender</option><option value="Woman">Woman</option><option value="Man">Man</option><option value="Non-binary">Non-binary</option><option value="Prefer not to say">Prefer not to say</option></select></label>}
          {searchMode === "reviews" && <label>Experience category<select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(item => <option key={item} value={item}>{categoryLabel(item)}</option>)}</select></label>}
          <button className="primary-btn" onClick={runAdvancedSearch} disabled={searching}>{searching ? "Searching…" : searchMode === "profiles" ? "Search profiles" : "Search reviews"} ↗</button>
        </div>}
        {hasSearched && <div className="live-search-results"><h3>{searchMode === "profiles" ? "Profile results" : "Review results"} ({liveResults.length})</h3>{searchMessage && <p>{searchMessage}</p>}
          {searchMode === "profiles" ? liveResults.map(person => <article key={person.id}><div><strong>{person.public_first_name}</strong><span>{person.town}{person.gender ? ` · ${person.gender}` : ""}</span>{person.email_verified && <small className="claimed-pill">✓ Verified Account</small>}</div><a href={`/profile/${person.public_slug}`}>View profile ↗</a></article>) :
            liveResults.map(review => <article key={review.id}><div><strong>{review.headline}</strong><span>{categoryLabel(review.category)} · {review.rating}/5 · {review.public_first_name} · {review.town}</span></div><p>{review.body}</p><a href={`/profile/${review.public_slug}`}>View profile ↗</a></article>)}
        </div>}
        <div className="filters">{categories.map(item => <button key={item} className={category === item ? "filter active" : "filter"} onClick={() => setCategory(item)}>{categoryLabel(item)}</button>)}</div>
        <div className="review-grid">{visible.map((item: any) => <article className="review-card" key={item.id || item.title}><div className="card-top"><span className="card-category">{categoryLabel(item.category)}</span><span className="card-date">{item.date}</span></div>{!item.isExample && <div className="review-attribution"><div className="reviewer-byline">Reviewed by {item.reviewerProfileSlug ? <a href={`/profile/${encodeURIComponent(item.reviewerProfileSlug)}`}>{item.reviewerDisplayName || "Trystpilot member"}</a> : <span>{item.reviewerDisplayName || "Trystpilot member"}</span>}</div><div className="review-subject">Review of <a href={`/profile/${encodeURIComponent(item.publicSlug)}`}>{item.reviewedPersonFirstName || "Trystpilot member"}</a>{(item.reviewedPersonAge || item.reviewedPersonTown) && <span className="review-person-meta">{[item.reviewedPersonAge ? `Age ${item.reviewedPersonAge}` : "", item.reviewedPersonTown].filter(Boolean).join(" · ")}{ " · reviewer-provided"}</span>}</div></div>}<div className="rating"><strong>{item.rating}</strong><StarRating score={Number(item.rating)} /><span className={`rating-flag ${ratingFlagTone(item.rating)}`} role="img" aria-label={ratingFlagLabel(item.rating)} title={ratingFlagLabel(item.rating)}>⚑︎</span></div><h3>{item.title}</h3><p>{item.body}</p><div className="card-bottom"><span className="topic-tag">{item.tag}</span>{item.isExample ? <span className="read-more">Example story</span> : <a className="read-more" href={`/profile/${item.publicSlug}`}>View profile ↗</a>}</div></article>)}</div>
        {visible.length === 0 && <p className="empty">No experiences match that search. Try another term or category.</p>}
        {publishedReviews.length < 3 && <p className="sample-note">Illustrative examples remain here until more community reviews are published.</p>}
      </section>

      <section className="profiles-section" id="profiles"><div className="section-heading"><div><div className="eyebrow dark"><span className="eyebrow-line" /> YOUR PROFILE, YOUR CHOICE</div><h2>Good experiences<br /><em>worth sharing.</em></h2></div><p>Claim your profile, bring together the reviews linked to you, and share one simple link with someone you are getting to know.</p></div><div className="profile-feature"><div className="profile-feature-top"><div className="profile-avatar"><img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=240&h=240&fit=crop&crop=faces" alt="Illustrative portrait of a man" /></div><div className="profile-feature-name"><h3>James</h3><span>Brighton · Example profile</span></div><span className="claimed-pill">✓ Claimed profile</span></div><div className="profile-stats"><div><strong>4.8/5 <span className="rating-flag green" role="img" aria-label="Green flag: positive rating" title="Green flag: positive rating">⚑︎</span></strong><span>Example average</span></div><div><strong>6</strong><span>Published reviews</span></div><div><strong>3</strong><span>Experience categories</span></div></div><p className="profile-feature-copy">A public profile brings together approved reviews linked to this person. Only their first name and town are shown in this example.</p><div className="profile-feature-actions"><a className="primary-btn" href="/profile/james-smith-4821">View example profile <span>↗</span></a><button className="text-btn profile-claim-btn" onClick={() => setShowClaim(true)}>How do I claim mine? ↗</button></div><div className="share-link-preview"><span>trystpilot.co.uk/profile/james-smith-4821</span><a href="/profile/james-smith-4821">Open link ↗</a></div></div><p className="sample-note">James and all reviews shown are fictional examples. The portrait is a generic illustrative image, not a real Trystpilot member.</p></section>

      <section className="standards" id="standards"><div className="standards-copy"><div className="eyebrow"><span className="eyebrow-line" /> OUR PROMISE</div><h2>Honest stories.<br /><em>Handled responsibly.</em></h2><p>Trust starts with how a community treats people. Trystpilot is being designed around clear standards, careful moderation and respect for privacy.</p></div><div className="standard-list"><div><span>01</span><section><h3>First-hand experiences</h3><p>Share what you personally experienced. Keep speculation and hearsay out.</p></section></div><div><span>02</span><section><h3>Privacy by design</h3><p>No addresses, contact details, intimate images or identifying personal information.</p></section></div><div><span>03</span><section><h3>Fairness and moderation</h3><p>Reports, complaints and a right-to-reply process are essential before public publishing.</p></section></div></div></section>

      <section className="closing"><div className="eyebrow"><span className="eyebrow-line" /> YOUR EXPERIENCE MATTERS</div><h2>Make space for<br /><em>better conversations.</em></h2><button className="primary-btn" onClick={() => { setShowForm(true); setSubmitted(false); }}>Share an experience <span>↗</span></button></section>
      <footer><a className="brand" href="#"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" className="brand-logo" /></a><div className="footer-links"><a href="/account/login">Sign in</a><a href="/account/register">Create account</a><a href="/claim">Claim a profile</a><a href="/dating-reviews">Dating reviews</a><a href="/relationship-experiences">Relationship experiences</a><a href="/how-it-works">How it works</a><a href="/share-your-experience">Share your experience</a><a href="/report">Report a concern</a><a href="/contact">Contact us</a><a href="/account-recovery">Account recovery</a><a href="/privacy">Privacy</a><a href="/community-standards">Community standards</a><a href="/review-policy">Reviews &amp; complaints</a><a href="/terms">Terms</a><a href="/cookies">Cookies</a><a href="/admin/login">Staff access</a></div><span>Thoughtful by design. Built with care.</span><span>© 2026 Trystpilot</span></footer>

      {showClaim && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowClaim(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="claim-title"><button className="modal-close" onClick={() => setShowClaim(false)} aria-label="Close">×</button><div className="eyebrow dark">CLAIM YOUR PROFILE</div><h2 id="claim-title">Make it<br /><em>yours.</em></h2><p>In the full service, you will create an account, find the profile linked to you and verify access to the mobile number associated with it. You will then be able to request ownership and, once approved, respond to reviews and share your profile link.</p><div className="privacy-reminder">Photographic ID checks are not part of this first stage. This preview does not collect details or submit a claim.</div><button className="primary-btn full" onClick={() => setShowClaim(false)}>Got it</button></section></div>}
      {showForm && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowForm(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button className="modal-close" onClick={() => setShowForm(false)} aria-label="Close">×</button>{submitted ? <><div className="eyebrow dark">{submissionAutoApproved ? "AUTOMATICALLY APPROVED" : "RECEIVED FOR REVIEW"}</div><h2 id="modal-title">Thank<br /><em>you.</em></h2><p>{submissionAutoApproved ? "Your 4- or 5-star review passed our initial safety checks and has been automatically approved. If the associated profile is already public, the review can now appear there." : "Your experience has been saved privately and is awaiting moderation. It will not appear publicly unless approved by the Trystpilot team."}</p>{submissionMatch && <div className="privacy-reminder"><strong>Potential profile match found.</strong><p>We found an existing profile associated with the mobile number you entered{submissionMatch.previous_review_count > 0 ? `, with ${submissionMatch.previous_review_count} previous ${submissionMatch.previous_review_count === 1 ? "review" : "reviews"} linked to it` : ""}. This is a possible number match, not confirmation of identity or proof that experiences overlapped.</p>{submissionMatch.profile_is_public ? <a className="review-report-link" href={`/profile/${submissionMatch.public_slug}`} target="_blank" rel="noreferrer">View the matching profile ↗</a> : <p>The profile is not publicly available yet, so there is no public link to open at this stage.</p>}</div>}<button className="primary-btn" onClick={() => { setShowForm(false); setSubmitted(false); setSubmissionMatch(null); setSubmissionAutoApproved(false); }}>Close</button></> : <><div className="eyebrow dark">SHARE WITH CARE</div><h2 id="modal-title">Tell your<br /><em>story.</em></h2><p className="form-intro">Sign in is required. New profile details and reviews are held for moderation before anything is made public.</p><form onSubmit={submitReview}><label>Person's first name<input value={personFirstName} onChange={e => setPersonFirstName(e.target.value)} maxLength={40} required placeholder="First name only" /></label><label>Age (optional)<input type="number" min="18" max="120" value={personAge} onChange={e => setPersonAge(e.target.value)} placeholder="Age, if known" /></label><label>Town or city (optional)<input value={personTown} onChange={e => setPersonTown(e.target.value)} maxLength={80} placeholder="Add a town or city if known" /></label><label>Person’s mobile number<input type="tel" value={personMobile} onChange={e => setPersonMobile(e.target.value)} required placeholder="Mobile number of the person you are reviewing" /></label><p className="portal-note">You do not need to find or create a profile first. We use this private number to group feedback for the same person. If they join later with the same number, their existing feedback can be linked to their account. The number is never shown publicly.</p><label>Gender (optional)<select value={personGender} onChange={e => setPersonGender(e.target.value)}><option value="">Prefer not to say</option><option value="Woman">Woman</option><option value="Man">Man</option><option value="Non-binary">Non-binary</option></select></label><label>Experience category<select value={reviewCategory} onChange={e => setReviewCategory(e.target.value)}><option>Dating</option><option>Relationships</option><option>Casual &amp; Hookups</option></select></label><label>Your rating<select value={reviewRating} onChange={e => setReviewRating(e.target.value)}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Mixed</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label><label>Review headline<input value={reviewHeadline} onChange={e => setReviewHeadline(e.target.value)} minLength={5} maxLength={120} required placeholder="Summarise your experience" /></label><label>Your experience<textarea rows={5} value={reviewBody} onChange={e => setReviewBody(e.target.value)} minLength={20} maxLength={3000} required placeholder="Focus on what you personally experienced. Avoid names and identifying details." /></label><div className="privacy-reminder">Do not include surnames, contact details, addresses, workplaces, intimate images or other identifying information. Only share first-hand experiences.</div><label className="consent"><input type="checkbox" required /> I confirm this is a first-hand account and contains no identifying personal information.</label>{submissionMessage && <p className="portal-note" role="alert">{submissionMessage} <a href="/account/register" target="_blank" rel="noreferrer">Create an account</a> or <a href="/account/login" target="_blank" rel="noreferrer">sign in</a> · <a href="/account" target="_blank" rel="noreferrer">Complete your profile</a>.</p>}{duplicateWarning && <div className="privacy-reminder" role="alert"><strong>Potential duplicate review.</strong><p>There are {duplicateWarning.count} existing {duplicateWarning.count===1?"review":"reviews"} linked to this mobile number. This may be a repeat submission. A number match is not proof of identity or that experiences overlap. If you continue, your review will be sent to the admin team for manual moderation.</p><button type="button" className="primary-btn" onClick={()=>{setDuplicateAcknowledged(true);setDuplicateWarning(null);}}>I understand — continue</button><button type="button" className="text-btn" onClick={()=>{setDuplicateWarning(null);setDuplicateAcknowledged(false);}}>Go back</button></div>}<button className="primary-btn full" type="submit" disabled={submitting}>{submitting ? "Submitting…" : "Submit review"} <span>↗</span></button></form></>}</section></div>}
    </main>
  );
}