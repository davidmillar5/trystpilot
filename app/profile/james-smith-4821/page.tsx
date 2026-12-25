"use client";

import { useState } from "react";

function StarRating({ score }: { score: number }) { return <span className="rating-stars" role="img" aria-label={`${score} out of 5 stars`}>{[1,2,3,4,5].map((star) => <span className={star <= Math.round(score) ? "filled" : "empty"} key={star}>{star <= Math.round(score) ? "★" : "☆"}</span>)}</span>; }

export default function ExampleProfile() {
  const [copied, setCopied] = useState(false);
  const [showClaim, setShowClaim] = useState(false);
  const profileUrl = "https://trystpilot.co.uk/profile/james-smith-4821";

  async function shareProfile() {
    const shareData = { title: "James | Trystpilot example profile", text: "See this illustrative Trystpilot profile", url: profileUrl };
    try {
      if (navigator.share) await navigator.share(shareData);
      else await navigator.clipboard.writeText(profileUrl);
    } catch { /* The visitor may dismiss the native share sheet. */ }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(profileUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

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
            <div className="profile-avatar"><img src="https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=320&h=320&fit=crop&crop=faces" alt="Generic illustrative portrait of a man" /></div>
            <div className="profile-feature-name"><h1>James</h1><span>Brighton · Example profile</span></div>
            <span className="claimed-pill">✓ Claimed profile</span>
          </div>
          <p>This example shows how a claimed profile could bring together approved feedback linked to one person. The public profile displays a first name only.</p>
          <div className="profile-page-stats">
            <div><strong>4.8/5 <span className="rating-flag green" role="img" aria-label="Green flag: positive rating" title="Positive rating">⚑︎</span></strong><span>Illustrative average</span></div>
            <div><strong>6</strong><span>Published feedback</span></div>
            <div><strong>3</strong><span>Categories</span></div>
          </div>
        </section>

        <section className="example-bio-panel">
          <div className="example-bio-copy">
            <span className="example-section-kicker">GET TO KNOW ME</span>
            <h2>A little about James</h2>
            <p>Easy-going, positive and always up for a laugh. I enjoy good conversation, weekends away, discovering new places and spending time with friends. Honesty, kindness and a good sense of humour go a long way.</p>
          </div>
          <div className="example-socials">
            <span className="example-section-kicker">AROUND THE WEB</span>
            <h3>Find me on social</h3>
            <div className="example-social-list">
              <a className="example-social-chip" href="https://www.instagram.com/james_example/" target="_blank" rel="noreferrer"><strong>Instagram</strong><small>@james_example ↗</small></a>
              <a className="example-social-chip" href="https://www.facebook.com/james.example/" target="_blank" rel="noreferrer"><strong>Facebook</strong><small>James Example ↗</small></a>
              <a className="example-social-chip" href="https://www.tiktok.com/@james_example" target="_blank" rel="noreferrer"><strong>TikTok</strong><small>@james_example ↗</small></a>
              <a className="example-social-chip" href="https://x.com/james_example" target="_blank" rel="noreferrer"><strong>X</strong><small>@james_example ↗</small></a>
            </div>
          </div>
          <p className="example-profile-hint">A claimed profile can include a short bio and optional links to social accounts. Add only the details you’re comfortable sharing publicly.</p>
        </section>

        <section className="example-gallery-panel">
          <div className="example-gallery-heading">
            <div><span className="example-section-kicker">A LITTLE MORE TO SHARE</span><h2>Photo gallery</h2></div>
            <span className="example-gallery-optional">OPTIONAL</span>
          </div>
          <div className="example-gallery-empty">
            <span className="example-gallery-plus">＋</span>
            <div><strong>Your photos, your choice</strong><p>People who claim their profile can optionally add a small gallery of photos. Nothing needs to be added.</p></div>
          </div>
        </section>

        <section className="profile-review-list">
          <h2>Experiences linked to James</h2>
          <article className="profile-review-item">
            <div className="review-item-top"><span>Dating</span><span><StarRating score={5} /> <span className="rating-flag green" role="img" aria-label="Green flag: positive rating" title="Positive rating">⚑︎</span> · Example feedback</span></div>
            <h3>A genuinely thoughtful first date</h3>
            <p>Good communication, clear plans and a relaxed experience. I felt comfortable and respected throughout.</p>
          </article>
          <article className="profile-review-item">
            <div className="review-item-top"><span>Relationships</span><span>★★★★★ <span className="rating-flag green" role="img" aria-label="Green flag: positive rating" title="Positive rating">⚑︎</span> · Example feedback</span></div>
            <h3>Genuinely caring</h3>
            <p>Really enjoyed getting to know this person. They were considerate, open and thoughtful.</p>
          </article>
          <article className="profile-review-item">
            <div className="review-item-top"><span>Casual Connections</span><span><StarRating score={4} /> <span className="rating-flag green" role="img" aria-label="Green flag: positive rating" title="Positive rating">⚑︎</span> · Example feedback</span></div>
            <h3>Clear expectations make a difference</h3>
            <p>We were both open about what we wanted, which made the experience positive and straightforward.</p>
          </article>
        </section>

        <section className="profile-share-panel">
          <h3>Share your profile</h3>
          <p>Once someone has claimed their profile, they can share a unique link to the feedback linked to them. Anyone with the link can view the public profile without creating an account.</p>
          <div className="profile-share-url">{profileUrl}</div>
          <div className="profile-page-actions">
            <button className="primary-btn" onClick={copyLink}>{copied ? "Link copied ✓" : "Copy profile link ↗"}</button>
            <button className="text-btn" onClick={shareProfile}>Share profile ↗</button>
            <a className="text-btn" href={`https://wa.me/?text=${encodeURIComponent("See this Trystpilot profile: " + profileUrl)}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>
            <button className="text-btn" onClick={() => setShowClaim(true)}>Claim this profile</button>
          </div>
        </section>
        <p className="sample-note">Demonstration only. James, the feedback, rating and claimed status are fictional. No real person has claimed this profile and no feedback entries are stored or published by this page.</p>
      </div>
      {showClaim && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowClaim(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="claim-profile-title"><button className="modal-close" onClick={() => setShowClaim(false)} aria-label="Close">×</button><div className="eyebrow dark">PROFILE OWNERSHIP</div><h2 id="claim-profile-title">Claim this<br /><em>profile.</em></h2><p>Profile claims are being prepared. The finished process will ask you to create an account, match the private mobile number already associated with the listing, verify control of that number and submit the claim for moderation. Your mobile number and date of birth will never appear on the public profile.</p><div className="privacy-reminder">This example profile is fictional. The claim form is not active yet; we are building the secure matching and verification process before accepting claims.</div><button className="primary-btn full" onClick={() => setShowClaim(false)}>Close</button></section></div>}
    </main>
  );
}
