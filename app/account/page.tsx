"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [mobile, setMobile] = useState("");
  const [bio, setBio] = useState("");
  const [slug, setSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace("/account/login?next=/account"); return; }
      const { data: member } = await supabase.from("member_profiles")
        .select("display_name,public_slug,biography").eq("id", user.id).maybeSingle();
      const { data: contact } = await supabase.from("member_profile_private")
        .select("mobile_number").eq("user_id", user.id).maybeSingle();
      const { data: matchedProfile } = await supabase.from("reviewed_people")
        .select("public_slug").eq("member_match_id", user.id)
        .eq("publication_status", "approved").order("created_at", { ascending: true }).limit(1).maybeSingle();
      if (!active) return;
      setDisplayName(member?.display_name || user.user_metadata?.display_name || "");
      setSlug(matchedProfile?.public_slug || member?.public_slug || "");
      setBio(member?.biography || "");
      setMobile(contact?.mobile_number || user.user_metadata?.mobile_number || "");
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, [router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("save_member_profile", {
        p_display_name: displayName.trim(),
        p_mobile_number: mobile.trim(),
        p_biography: bio.trim()
      });
      if (error) throw error;
      setSlug(data);
      setMessage("Your profile has been saved. Your mobile number remains private.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "We couldn't save your profile. Please try again.");
    } finally { setBusy(false); }
  }

  if (loading) return <main className="portal-page"><section className="portal-card"><p>Loading your account…</p></section></main>;
  return <main className="portal-page">
    <header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/">Back to home ↗</Link></header>
    <section className="portal-card portal-wide">
      <div className="eyebrow dark">MEMBER ACCOUNT</div>
      <h1>Your account<br/><em>&amp; profile.</em></h1>
      <p>Complete your member profile to leave reviews and build a contribution history. Your mobile number is private and is used only to match reviews to the right profile.</p>
      <form onSubmit={save}>
        <label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required maxLength={60} autoComplete="nickname" /></label>
        <label>Mobile number<input type="tel" value={mobile} onChange={e=>setMobile(e.target.value)} required autoComplete="tel" placeholder="e.g. 07700 900123" /></label>
        <label className="portal-consent"><input type="checkbox" required/><span>I confirm this is my mobile number and understand it will be used privately for review matching.</span></label><p className="portal-note">No SMS is sent at this stage. This self-confirmation is not independent proof of identity or ownership.</p>
        <label>Short bio (optional)<textarea rows={4} maxLength={500} value={bio} onChange={e=>setBio(e.target.value)} placeholder="A little about yourself…" /></label>
        {message && <p className="portal-note" role="status">{message}</p>}
        <button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Saving…" : slug ? "Update profile" : "Create my profile"} ↗</button>
      </form>
      {slug && <div className="portal-links"><Link href={"/profile/"+slug}>View your public profile ↗</Link></div>}
      <div className="portal-links"><Link href="/account/profile">Manage profile picture</Link><Link href="/account/claimed-profile">Manage a claimed review profile</Link></div>
    </section>
  </main>;
}
