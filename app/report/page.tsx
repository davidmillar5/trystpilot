"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

const reasons = ["This is about me and identifies me incorrectly","It contains private or identifying information","It contains harassment, threats or abusive content","It contains false or misleading information","It contains intimate or highly sensitive information","It may be unlawful or defamatory","It breaches the Community Standards","Other concern"];

export default function ReportPage() {
  const [target,setTarget] = useState("");
  const [reason,setReason] = useState(reasons[0]);
  const [details,setDetails] = useState("");
  const [email,setEmail] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [success,setSuccess] = useState(false);

  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMessage(""); setSuccess(false);
    try {
      const supabase = createClient();
      const {data:{user}} = await supabase.auth.getUser();
      if(!user) throw new Error("Please sign in before submitting a report. If you do not have an account, you can create one free of charge.");
      const raw = target.trim();
      let reviewId:string|null = null;
      let personId:string|null = null;
      const uuid = raw.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0];
      if(uuid) {
        const review = await supabase.from("reviews").select("id,person_id").eq("id",uuid).maybeSingle();
        if(review.data){reviewId=review.data.id;personId=review.data.person_id;}
        else {
          const person = await supabase.from("reviewed_people").select("id").eq("id",uuid).maybeSingle();
          if(person.data) personId=person.data.id;
        }
      } else {
        const slug = raw.split("?")[0].replace(/\/$/,"").split("/").pop() || "";
        const person = await supabase.from("reviewed_people").select("id").eq("public_slug",slug).maybeSingle();
        if(person.data) personId=person.data.id;
      }
      if(!reviewId && !personId) throw new Error("We couldn't match that link to a Trystpilot review or profile. Please copy the link from the page you are reporting.");
      const {error} = await supabase.from("reports").insert({reporter_id:user.id,review_id:reviewId,person_id:personId,reason,details:details.trim()+(email.trim()?"\n\nContact email: "+email.trim():"")});
      if(error) throw error;
      setSuccess(true);setMessage("Your concern has been sent to the moderation team. We will assess it in line with our Reviews and Complaints Policy.");
      setTarget("");setDetails("");setEmail("");
    } catch(err) { setMessage(err instanceof Error ? err.message : "We couldn't send your report. Please try again."); }
    finally {setBusy(false);}
  }

  return <main className="portal-page"><header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/">Back to home ↗</Link></header><section className="portal-card portal-wide"><div className="eyebrow dark">SAFETY &amp; COMPLAINTS</div><h1>Report a<br/><em>concern.</em></h1><p>If a Trystpilot profile or review concerns you, use this form to report privacy, identification, safety, accuracy or other policy issues. You do not need to be the reviewer to raise a concern, but you do need a member account to submit through this first version.</p><div className="privacy-reminder">For immediate danger or an emergency, contact the relevant emergency service. This form is not an emergency response service. Do not include passwords, identity documents, intimate images or unnecessary sensitive information.</div><form onSubmit={submit}><label>Link to the Trystpilot profile or review<input value={target} onChange={e=>setTarget(e.target.value)} required placeholder="Paste the page link here" /></label><label>What is your concern?<select value={reason} onChange={e=>setReason(e.target.value)}>{reasons.map(r=><option key={r}>{r}</option>)}</select></label><label>Tell us a little more<textarea value={details} onChange={e=>setDetails(e.target.value)} required minLength={20} maxLength={3000} rows={6} placeholder="Explain what concerns you and what you would like us to review. Please keep it factual." /></label><label>Contact email (optional)<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Where we can contact you if needed" /></label><label className="portal-consent"><input type="checkbox" required /> I confirm this report is made honestly and that the information I have provided is accurate to the best of my knowledge.</label><button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Sending report…" : "Submit concern"} ↗</button></form>{message && <p className={success ? "portal-note portal-success" : "portal-note"} role="status">{message}</p>}<div className="portal-links"><Link href="/review-policy">Read our Reviews &amp; Complaints Policy</Link><Link href="/community-standards">Community Standards</Link><Link href="/privacy">Privacy Notice</Link><Link href="/account/login">Sign in</Link><Link href="/account/register">Create an account</Link></div></section></main>;
}