"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage(){
  const router = useRouter();
  const [displayName,setDisplayName] = useState("");
  const [email,setEmail] = useState("");
  const [mobile,setMobile] = useState("");
  const [password,setPassword] = useState("");
  const [confirm,setConfirm] = useState("");
  const [accepted,setAccepted] = useState(false);
  const [emailPrefs,setEmailPrefs] = useState({review_received:false,review_approved:false,review_rejected:false,review_removed:false,amendment_approved:false,amendment_declined:false,claim_approved:false,claim_rejected:false,review_response:false});
  const [message,setMessage] = useState("");
  const [success,setSuccess] = useState(false);
  const [busy,setBusy] = useState(false);

  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault(); setMessage(""); setSuccess(false);
    if(password !== confirm){ setMessage("Your passwords do not match."); return; }
    if(mobile.replace(/\D/g, "").length < 10){ setMessage("Please enter a valid mobile number."); return; }
    if(!accepted){ setMessage("Please agree to the community standards before registering."); return; }
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { display_name: displayName, mobile_number: mobile.trim(), email_notification_preferences: emailPrefs }, emailRedirectTo: window.location.origin + "/auth/callback?next=/account/confirmed" }
      });
      if(error) throw error;
      if(data.session){ router.push("/account/settings?onboarding=1"); router.refresh(); }
      else {
        setSuccess(true);
        setMessage("Your account request has been received. We've sent a confirmation email to the address you entered. Please check your inbox. If it isn't there within a few minutes, check your Spam or Junk folder and look for an email from Supabase / Trystpilot. You must click the confirmation link before you can sign in.");
      }
    } catch(err) {
      setMessage(err instanceof Error ? err.message : "Unable to create your account. Please try again.");
    } finally { setBusy(false); }
  }

  return <main className="portal-page"><header className="portal-header"><Link href="/"><img src="/trystpilot-wordmark-updated.png" alt="Trystpilot" /></Link><Link href="/">Back to home ↗</Link></header><section className="portal-card"><div className="eyebrow dark">JOIN THE COMMUNITY</div><h1>Create your<br/><em>account.</em></h1><p>Create an account to build your member profile, leave reviews and contribute to the Trystpilot community. After confirming your email, you’ll choose your town or city to publish your public member profile. You can change your town later from your account settings.</p><form onSubmit={submit}><label>Your display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="How you'd like to appear" required autoComplete="nickname" maxLength={60}/></label><label>Mobile number<input type="tel" value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="e.g. 07700 900123" required autoComplete="tel"/></label><label className="portal-consent"><input type="checkbox" required/><span>I confirm this is my mobile number and understand it will be used privately to match reviews.</span></label><p className="portal-note">No SMS verification is used at this stage. This is a self-confirmation, not independent proof of ownership.</p><div className="profile-onboarding-subhead"><h2>Email notifications</h2><p>Choose which account updates you would like us to email you about. You will still see all notifications in your account bell.</p></div>
{([{key:"review_received",label:"A new review is published on my profile"},{key:"review_approved",label:"My submitted review is approved"},{key:"review_rejected",label:"My submitted review is not approved"},{key:"review_removed",label:"A review I submitted is removed"},{key:"amendment_approved",label:"My review correction or removal request is approved"},{key:"amendment_declined",label:"My review correction or removal request is declined"},{key:"claim_approved",label:"My profile claim is approved"},{key:"claim_rejected",label:"My profile claim is declined"},{key:"review_response",label:"A profile owner responds to a review"}] as const).map(item=><label className="portal-consent" key={item.key}><input type="checkbox" checked={emailPrefs[item.key]} onChange={e=>setEmailPrefs(current=>({...current,[item.key]:e.target.checked}))}/><span>{item.label}</span></label>)}
<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email"/></label><label>Create password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 12 characters" required autoComplete="new-password" minLength={12}/></label><label>Confirm password<input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Enter password again" required autoComplete="new-password" minLength={12}/></label><label className="portal-consent"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>I agree to the <a href="/terms">Terms of Use</a> and <a href="/community-standards">Community Standards</a>, and acknowledge the <a href="/privacy">Privacy Notice</a>. Submissions are subject to moderation.</span></label><button className="primary-btn full" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button></form>{message && <p className={success ? "portal-note portal-success" : "portal-note"} role="status">{success && <strong>Almost there — confirm your email address.</strong>}{success && <><br/><br/></>}{message}</p>}<p className="portal-note">Your password is handled by Supabase Authentication. Trystpilot does not store your password directly.</p><div className="portal-links"><span>Already a member? <Link href="/account/login">Sign in</Link></span></div></section></main>
}
