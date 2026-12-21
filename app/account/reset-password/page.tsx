"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (password.length < 12) {
      setMessage("Choose a password with at least 12 characters.");
      return;
    }
    if (password !== confirm) {
      setMessage("Your passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setMessage("Your password has been updated. You can now sign in.");
      window.setTimeout(() => router.push("/account/login"), 1200);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We couldn't update your password. Please request a fresh reset link.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="portal-page"><header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/account/login">Back to sign in ↗</Link></header><section className="portal-card"><div className="eyebrow dark">ACCOUNT SUPPORT</div><h1>Choose a new<br/><em>password.</em></h1><p>Use at least 12 characters. You'll need to open this page using the secure link sent to your email.</p><form onSubmit={submit}><label>New password<input type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={12} autoComplete="new-password"/></label><label>Confirm new password<input type="password" value={confirm} onChange={event => setConfirm(event.target.value)} required minLength={12} autoComplete="new-password"/></label><button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Updating password…" : "Update password"}</button></form>{message && <p className="portal-note" role="status">{message}</p>}</section></main>;
}
