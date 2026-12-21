"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin + "/account/reset-password"
      });
      if (error) throw error;
      setMessage("If an account exists for that email address, a password reset link will be sent. Please check your inbox and spam folder.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't request a reset link. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="portal-page"><header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/account/login">Back to sign in ↗</Link></header><section className="portal-card"><div className="eyebrow dark">ACCOUNT SUPPORT</div><h1>Reset your<br/><em>password.</em></h1><p>Enter the email address associated with your account. We'll send a secure reset link if an account exists.</p><form onSubmit={submit}><label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" required autoComplete="email"/></label><button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Sending request…" : "Send reset link"}</button></form>{message && <p className="portal-note" role="status">{message}</p>}<p className="portal-note">For your privacy, this page won't reveal whether an email address has an account.</p></section></main>;
}
