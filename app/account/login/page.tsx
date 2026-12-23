"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage(){
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);

  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({email,password});
      if(error) throw error;
      const next = new URLSearchParams(window.location.search).get("next");
      router.push(next && next.startsWith("/") && !next.startsWith("//") ? next : "/account");
      router.refresh();
    } catch(err) {
      setMessage(err instanceof Error ? err.message : "Unable to sign in. Please try again.");
    } finally { setBusy(false); }
  }

  return <main className="portal-page"><header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/">Back to home ↗</Link></header><section className="portal-card"><div className="eyebrow dark">MEMBER ACCOUNT</div><h1>Welcome<br/><em>back.</em></h1><p>Sign in to manage your profile, respond to reviews and keep track of your activity.</p><form onSubmit={submit}><label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email"/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Your password" required autoComplete="current-password"/></label><button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button></form>{message && <p className="portal-note" role="alert">{message}</p>}<div className="portal-links"><Link href="/account/forgot-password">Forgot password?</Link><span>New to Trystpilot? <Link href="/account/register">Create an account</Link></span></div></section></main>
}
