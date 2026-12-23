"use client";

import Link from "next/link";

export default function EmailConfirmedPage() {
  return (
    <main className="portal-page">
      <header className="portal-header">
        <Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link>
        <Link href="/">Back to home ↗</Link>
      </header>
      <section className="portal-card" style={{ textAlign: "center" }}>
        <div className="eyebrow dark">EMAIL CONFIRMED</div>
        <h1>Thank you for<br /><em>confirming.</em></h1>
        <p>Your email address has been confirmed. Let’s build your Trystpilot profile. You can add as much or as little detail as you like.</p>
        <Link className="primary-btn full" href="/account?onboarding=1" style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", marginTop: 26 }}>
          Build your profile
        </Link>
        <p className="portal-note">Your display name and mobile number are used for private review matching. Everything else is optional.</p>
      </section>
    </main>
  );
}
