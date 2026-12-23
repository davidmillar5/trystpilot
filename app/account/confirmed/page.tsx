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
        <p>Your email address has been successfully confirmed. Your Trystpilot account is ready.</p>
        <Link className="primary-btn full" href="/account/login?next=/account" style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", marginTop: 26 }}>
          Sign in
        </Link>
        <p className="portal-note">Welcome to Trystpilot.</p>
      </section>
    </main>
  );
}
