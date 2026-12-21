"use client";

import { useState } from "react";

export default function ExampleProfile() {
  const [copied, setCopied] = useState(false);
  const [showClaim, setShowClaim] = useState(false);
  const profileUrl = "https://trystpilot.co.uk/profile/james-smith-4821";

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
            <div className="profile-avatar">J</div>
            <div className="profile-feature-name"><h1>James</h1><span>Brighton · Example profile</span></div>
            <span className="claimed-pill">✓ Claimed profile</span>
          </div>
          <p>This example shows how a claimed profile could bring together approved reviews linked to one person. The public profile displays a first name only.</p>
          <div className="profile-page-stats">
            <div><strong>4.8/5</strong><span>Illustrative average</span></div>
            <div><strong>6</strong><span>Published reviews</span></div>
            <div><strong>3</strong><span>Categories</span></div>
          </div>
        </section>

        <section className="profile-review-list">
          <h2>Experiences linked to James</h2>
          <article className="profile-review-item">
            <div className="review-item-top"><span>Dating</span><span>★★★★★ · Example review</span></div>
            <h3>A genuinely thoughtful first date</h3>
            <p>Good communication, clear plans and a relaxed experience. I felt comfortable and respected throughout.</p>
          </article>
          <article className="profile-review-item">
            <div className="review-item-top"><span>Relationships</span><span>★★★★★ · Example review</span></div>
            <h3>Genuinely caring</h3>
            <p>Really enjoyed getting to know this person. They were considerate, open and thoughtful.</p>
          </article>
          <article className="profile-review-item">
            <div className="review-item-top"><span>Casual &amp; Hookups</span><span>★★★★☆ · Example review</span></div>
            <h3>Clear expectations make a difference</h3>
            <p>We were both open about what we wanted, which made the experience positive and straightforward.</p>
          </article>
        </section>

        <section className="profile-share-panel">
          <h3>Share your profile</h3>
          <p>Once someone has claimed their profile, they can share a unique link to the reviews linked to them. Anyone with the link can view the public profile without creating an account.</p>
          <div className="profile-share-url">{profileUrl}</div>
          <div className="profile-page-actions">
            <button className="primary-btn" onClick={copyLink}>{copied ? "Link copied ✓" : "Copy profile link ↗"}</button>
            <button className="text-btn" onClick={() => setShowClaim(true)}>Claim this profile</button>
          </div>
        </section>
        <p className="sample-note">Demonstration only. James, the reviews, rating and claimed status are fictional. No real person has claimed this profile and no reviews are stored or published by this page.</p>
      </div>
      {showClaim && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowClaim(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="claim-profile-title"><button className="modal-close" onClick={() => setShowClaim(false)} aria-label="Close">×</button><div className="eyebrow dark">PROFILE OWNERSHIP</div><h2 id="claim-profile-title">Claim this<br /><em>profile.</em></h2><p>The full service will let you create an account, verify access to the mobile number associated with a profile and submit a claim for review. Once approved, you can respond to reviews and share your profile link.</p><div className="privacy-reminder">Photographic ID checks are not included in this first stage. This is a visual preview and does not submit a claim.</div><button className="primary-btn full" onClick={() => setShowClaim(false)}>Close</button></section></div>}
    </main>
  );
}
