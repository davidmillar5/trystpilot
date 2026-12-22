"use client";

import Link from "next/link";

export default function ClaimPage() {
  return (
    <main className="portal-page">
      <header className="portal-header">
        <Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link>
        <Link href="/">Back to home ↗</Link>
      </header>
      <section className="portal-card portal-wide">
        <div className="eyebrow dark">PROFILE OWNERSHIP</div>
        <h1>Claim your<br/><em>profile.</em></h1>
        <p>When you claim a profile, you can add a short bio, interests, an optional photo and social links, then share your profile with others. You cannot remove or rewrite reviews simply because you disagree with them. You can respond or raise a complaint for moderation.</p>
        <div className="claim-steps">
          <div><b>01</b><section><h3>Create an account</h3><p>Sign in or register with an email address.</p></section></div>
          <div><b>02</b><section><h3>Match your existing listing</h3><p>We will securely compare the mobile number you provide with the private number attached to a listing. We will not reveal whether a number is associated with a profile.</p></section></div>
          <div><b>03</b><section><h3>Verify and request ownership</h3><p>Control of the matching mobile number must be verified before a claim can be considered. A claim is then checked by our moderation team.</p></section></div>
          <div><b>04</b><section><h3>Build your public profile</h3><p>Once approved, add your age, optional profile photo, a short bio, interests and social links. Your date of birth and contact details remain private.</p></section></div>
        </div>
        <div className="privacy-reminder">The secure matching and mobile-verification workflow is not active yet. We are not accepting claim requests until it is ready. Do not send phone numbers or identity documents through this preview.</div>
        <Link className="primary-btn portal-button" href="/account/register">Create an account <span>↗</span></Link>
      </section>
    </main>
  );
}
